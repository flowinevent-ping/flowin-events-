import { supabase, supabaseVivant, sessionOuverte } from './supabase'
import { lireFichePro } from './proFiche'
import type { FlowinEvent, FlowinJoueur, FlowinLot, FlowinPro } from './types'
import { sansGabarit } from './operations'
import { BASE_CANONIQUE } from './qrPermalien'
import { aujourdhuiParis } from './etatAnimation'

export interface ProDashboardData {
  pro: FlowinPro | null
  events: FlowinEvent[]
  joueurs: FlowinJoueur[]
  lots: FlowinLot[]
}

async function lireFichesPro(proId: string): Promise<{ data: FlowinPro[] | null }> {
  const { fiche, repli } = await lireFichePro(proId, typeof window === 'undefined' ? supabaseVivant : supabase)
  if (repli) {
    const { data } = await supabase.from('pros').select('*').eq('id', proId).limit(1)
    return { data: (data ?? null) as FlowinPro[] | null }
  }
  if (!fiche) return { data: [] }
  if (typeof window !== 'undefined') {
    const { data } = await supabase.from('pros').select('*').eq('id', proId).limit(1)
    if (data && data.length) return { data: data as FlowinPro[] }
  }
  return { data: [fiche as unknown as FlowinPro] }
}

export async function fetchProDashboard(proId: string): Promise<ProDashboardData> {
  const empty = { pro: null, events: [], joueurs: [], lots: [] }
  if (!proId) return empty

  /* Pro. Sécurité pros (21/11) : `pros` n'est plus lisible en anonyme. Fiche publique par RPC (sans coordonnées) ;
     avec la session du pro (navigateur), la fiche complète. RPC absente : ancien accès direct. */
  const { data: pros } = await lireFichesPro(proId)

  /* Events du pro */
  const { data: eventsBruts } = await supabase
    .from('events')
    .select('*')
    .eq('pro_id', proId)
    .order('date_d', { ascending: false })
  /* Le gabarit master n est jamais une operation (famille B) : filtre a la
     source, pour toutes les pages /pro qui passent par ici. */
  const events = sansGabarit(eventsBruts as FlowinEvent[] | null)

  if (!events?.length) return { pro: pros?.[0] ?? null, events: [], joueurs: [], lots: [] }

  const evIds = events.map(e => e.id)

  /* Joueurs : PLUS charges ici (securite 10/12/2026, sql/2026-12-10-fermer-pin-et-stats-joueurs.sql).
     pro_joueurs_stats exige desormais la session du pro (ou du Super Admin) ; ce chargement tourne dans un
     composant serveur, sans session. Les ecrans qui ont besoin du profil des joueurs (sexe, age, ville)
     appellent fetchJoueursStatsPro dans le navigateur : voir components/pro/ProfilJoueursPro.tsx. */
  const { data: lots } = await supabase
    .from('lots')
    .select('*')
    .in('event_id', evIds)

  return {
    pro: pros?.[0] ?? null,
    events: events as FlowinEvent[],
    joueurs: [],
    lots: (lots ?? []) as FlowinLot[],
  }
}

export interface JoueursStatsPro {
  joueurs: FlowinJoueur[]
  /** 'sans-session' : personne n'est connecte ; 'refuse' : connecte mais pas proprietaire ; 'erreur' : lecture impossible. */
  etat: 'ok' | 'sans-session' | 'refuse' | 'erreur'
}
export const MESSAGE_PROFIL_CONNEXION = 'Connectez-vous pour voir le profil de vos joueurs.'
export const MESSAGE_PROFIL_REFUS = 'Le profil des joueurs n’est pas accessible avec ce compte.'
export const MESSAGE_PROFIL_ERREUR = 'Le profil des joueurs n’a pas pu être chargé. Rechargez la page.'

/**
 * Profil pseudonymise des joueurs du pro (genre, tranche d'age, ville, code postal ; aucune coordonnee),
 * lu AVEC LA SESSION DU NAVIGATEUR : session du pro, ou jeton du Super Admin qui ouvre l'espace d'un pro
 * (ajoute par le client `supabase`, voir saDansEspacePro). A appeler depuis un composant client.
 * Avant l'application du SQL du 10/12 la fonction repond encore sans session ; apres, elle refuse :
 * l'ecran affiche alors un message, jamais des graphiques vides.
 */
export async function fetchJoueursStatsPro(proId: string): Promise<JoueursStatsPro> {
  if (!proId) return { joueurs: [], etat: 'ok' }
  if (typeof window === 'undefined') return { joueurs: [], etat: 'sans-session' }
  const r = await supabase.rpc('pro_joueurs_stats', { p_pro_id: proId })
  if (r.error) {
    if (!(await sessionOuverte())) return { joueurs: [], etat: 'sans-session' }
    const brut = `${r.error.code ?? ''} ${r.error.message ?? ''}`
    return { joueurs: [], etat: /42501|permission denied|acces refuse/i.test(brut) ? 'refuse' : 'erreur' }
  }
  /* Mode demo : une RPC court-circuitee rend un objet, pas une liste. */
  return { joueurs: (Array.isArray(r.data) ? r.data : []) as FlowinJoueur[], etat: 'ok' }
}

export function getQrUrl(event: FlowinEvent): string {
  return `${BASE_CANONIQUE}/parcours/${event.module}?ev=${event.id}`
}

/**
 * Cree une nouvelle animation (event) depuis le parcours Pro (/pro/jeu).
 * Reutilise integralement le schema `events` deja en prod (memes colonnes que les events crees
 * cote SA) -- rien invente. Le QR/lien de diffusion physique n'est PAS genere ici : conformement
 * a la regle validee avec Romain (28/07/2026), l'edition/impression du QR reste au Dashboard SA,
 * qui est le centre nevralgique de stockage. Cette fonction pose juste la demande dans
 * cfg.diffusion_demandee, a traiter manuellement par le SA pour l'instant (automatisation plus tard).
 */
export interface CreationAnimation {
  proId: string
  module: string
  nom: string
  dateD: string | null
  dateF: string | null
  banqueId?: string | null
  /** Contenu propre au jeu (referentiel 3/4/5). */
  cfgJeu?: Record<string, unknown>
  /* `valeur` : montant affiche sur le billet (« Valeur du bon »). */
  lots: { nom: string; quantite: number; valeur?: number; type: 'tirage' | 'instantane'; conditions: string
    /** Validité du lot gagné (configurateur 10/11/2026) : nombre de jours (lots.validite_jours), ou période du / au (cfg.lots). */
    validiteJours?: number | null; validiteDu?: string | null; validiteAu?: string | null
    /** Lot 6 A (24/11/2026) : cessible à un tiers (décision par défaut : non). Colonne lots.cessible = sql/2026-11-24-lots-cessible-qr-remplacer.sql ; toujours aussi dans cfg.lots. */
    cessible?: boolean }[]
  /** Identifiant décidé à l'avance (QR montrés avant la publication) ; sinon tiré ici. */
  id?: string
  regleRecompense?: { mode: 'tousLesX' | 'aleatoire'; everyX: number; probabilite: number }
  /** Audit promesse L3 (19/11/2026) : position et vignette du commerce, lues par carte_commerces_publique
   *  (events.lat/lng/adresse/photo_url). Absentes : l'animation n'apparaît pas sur la carte. */
  lieu?: { lat: number | null; lng: number | null; adresse: string | null; photoUrl: string | null } | null
  diffusionPhysique: boolean
  diffusionDigital: boolean
  diffusionQrTracking: boolean
  /** Lot A (10/11/2026) : publication par le pro = commande. L animation est enregistree en status 'pending'
   *  (non jouable, lib/etatAnimation) avec cfg.paiement.statut = 'en_attente' ; elle passe en 'upcoming' quand le pro
   *  declare son virement sur le bon de commande (public/bon-commande-animation.html). Absent (Super Admin) : en ligne. */
  paiement?: { offre: string; quizFlowin: boolean; customisation: boolean }
}
/** Identifiant d'une nouvelle animation : ev-<pro>-<6 caractères>. */
export const idAnimation = (proId: string) => 'ev-' + proId.replace(/^pro-/, '') + '-' + Math.random().toString(36).slice(2, 8)

export async function creerAnimation(params: CreationAnimation): Promise<{ ok: boolean; eventId: string | null; error?: string }> {
  const id = params.id || idAnimation(params.proId)
  const premierLot = params.lots[0]
  const premierInstantane = params.lots.find(l => l.type === 'instantane')
  const { error } = await supabase.from('events').insert({
    id,
    pro_id: params.proId,
    nom: params.nom,
    module: params.module,
    /* 20/11 (E2E prod) : sans paiement a declarer, l'animation est EN LIGNE (cf. Configurateur PAIEMENT_ACTIF=false).
       'upcoming' sans date la rendait injouable (« pas encore commencee ») alors que l'ecran annoncait « Votre jeu est en ligne ».
       Date de debut dans le futur : 'upcoming' (etatAnimation la garde fermee jusqu'au jour J). */
    couleur: '#1B3A5C', /* 13/12 : bleu de la charte par defaut (jamais le violet) */
    status: params.paiement ? 'pending' : (params.dateD && params.dateD.slice(0, 10) > aujourdhuiParis() ? 'upcoming' : 'live'),
    date_d: params.dateD,
    date_f: params.dateF,
    gain_ticket: params.lots.some(l => l.type === 'tirage'),
    gain_immediat: premierInstantane?.nom ?? null,
    ...(params.lieu ? { ...(params.lieu.lat !== null && params.lieu.lng !== null ? { lat: params.lieu.lat, lng: params.lieu.lng } : {}), adresse: params.lieu.adresse, ...(params.lieu.photoUrl ? { photo_url: params.lieu.photoUrl } : {}) } : {}),
    cfg: {
      /* Contenu propre au jeu (bonusBanques, spinSegments, voteItems) :
         memes cles que la creation SA, lues par les jeux. */
      ...(params.cfgJeu ?? {}),
      quizBanques: params.banqueId ? [params.banqueId] : [],
      /* Lien du QR, sur l identifiant definitif -- meme regle que lib/wizard.ts
         (famille G : 3 events sortaient sans). */
      qrUrl: `${BASE_CANONIQUE}/parcours/${params.module}?ev=${id}`,
      // lotNom/lotQuantite conserves pour compatibilite avec du code qui lirait encore un lot unique
      lotNom: premierLot?.nom ?? '',
      lotQuantite: premierLot?.quantite ?? 0,
      lots: params.lots,
      regleRecompense: params.regleRecompense ?? null,
      ...(params.paiement ? { paiement: { statut: 'en_attente', offre: params.paiement.offre, quiz_flowin: params.paiement.quizFlowin, customisation: params.paiement.customisation, cree_le: new Date().toISOString() } } : {}),
      diffusion_demandee: {
        physique: params.diffusionPhysique,
        digital: params.diffusionDigital,
        qr_tracking: params.diffusionQrTracking,
        statut: 'en_attente_sa',
      },
    },
  })
  if (error) { console.error('[creerAnimation]', error.message); return { ok: false, eventId: null, error: error.message } }

  /* FAMILLE C — les lots vont AUSSI dans la table `lots`, la seule que lisent
     l ecran Lots, le stock, le tirage et le destockage. cfg.lots reste ecrit
     pour la compatibilite. Identifiants : meme regle que la migration
     sql/materialiser_lots_cfg_en_table.sql ('lot-<event>-<rang>'). */
  if (params.lots.length) {
    const { data: pro } = await supabase.from('pros').select('partenaire_id').eq('id', params.proId).maybeSingle()
    const lignesLots = (avecCessible: boolean) => params.lots.map((l, i) => ({
      id: `lot-${id}-${i + 1}`,
      event_id: id,
      partenaire_id: (pro as { partenaire_id: string | null } | null)?.partenaire_id ?? null,
      titre: l.nom.trim() || 'Lot',
      nom: l.nom.trim() || 'Lot',
      quantite: l.quantite || 1,
      valeur: l.valeur ?? 0,
      valeur_euros: l.valeur ?? null,
      conditions: l.conditions.trim() || null,
      note: l.type === 'instantane' ? 'Type : gain instantané' : 'Type : tirage au sort',
      /* Colonne lots.validite_jours (sql/2026-11-10-tickets-animation.sql) : seulement si une durée est saisie. */
      ...(l.validiteJours && l.validiteJours > 0 ? { validite_jours: Math.round(l.validiteJours) } : {}),
      /* Période « du … au … » (sql/2026-11-10-finitions.sql) : appliquée aux billets par date_limite_tirage / valider_lot. */
      ...(l.validiteDu ? { valide_du: l.validiteDu } : {}),
      ...(l.validiteAu ? { valide_au: l.validiteAu } : {}),
      ...(avecCessible && typeof l.cessible === 'boolean' ? { cessible: l.cessible } : {}),
    }))
    let { error: eLots } = await supabase.from('lots').insert(lignesLots(true))
    /* Colonne lots.cessible pas encore créée (SQL non appliqué) : on retombe sur les colonnes existantes, cessible reste dans cfg.lots. */
    if (eLots && /cessible|column/i.test(eLots.message)) ({ error: eLots } = await supabase.from('lots').insert(lignesLots(false)))
    if (eLots) {
      console.error('[creerAnimation] lots', eLots.message)
      return { ok: false, eventId: id, error: `Animation créée, mais ses lots n’ont pas été enregistrés : ${eLots.message}` }
    }
  }
  return { ok: true, eventId: id }
}

export function getConversionRate(joueurs: FlowinJoueur[], total: number): number {
  if (!total) return 0
  return Math.round((joueurs.filter(j => j.optin).length / total) * 100)
}

/**
 * DEMANDE DE QUIZ REALISE PAR FLOWIN — la trace en base.
 *
 * Romain, 04/09 : « toujours du tracking, toujours zero perte ».
 *
 * La demande ne partait que par email (constat 12 de docs/audit-parcours.html) :
 * cote dashboard SA, rien ne disait qu un pro avait demande un quiz. Si le mail
 * se perdait, ou si le pro fermait l onglet Gmail sans envoyer, la demande
 * n existait nulle part.
 *
 * Elle est ecrite dans `crm_retours`, la table des demandes entrantes deja
 * lue par /dashboard/crm-retours -- pas dans une table nouvelle. Ses colonnes
 * correspondent deja (enseigne, contact_nom/tel/email, origine, produit, offre,
 * etat, note), et `origine` distingue la provenance : elle vaut aujourd hui
 * « bon-commande » et « landing », elle vaut desormais aussi
 * « pro-quiz-flowin ».
 *
 * ECRITE AVANT L OUVERTURE DU MAIL, volontairement : le mail depend d un client
 * externe qu on ne controle pas. La trace ne doit pas dependre de son envoi.
 */
export interface DemandeQuizFlowin {
  proId: string
  proNom: string
  theme: string
  contactNom: string
  contactTel: string
  contactEmail: string
  dispo?: string
  animationNom?: string
  jeu?: string
  dateD?: string | null
  dateF?: string | null
  /** Configurateur (10/11/2026) : l'audit relevait que l'adresse et le SIRET manquaient à la demande. */
  commerce?: string
  siret?: string
  adresse?: string
  cp?: string
  ville?: string
  /** Ce que le commerce veut faire connaître ou sonder. */
  objectif?: string
  eventId?: string | null
  bonus?: boolean
}

export async function enregistrerDemandeQuiz(d: DemandeQuizFlowin): Promise<{ ok: boolean; error?: string }> {
  const note = [
    `Thème souhaité : ${d.theme.trim() || '—'}`,
    d.objectif?.trim() ? `À faire connaître / sonder : ${d.objectif.trim()}` : null,
    d.bonus ? 'Jeu : quiz + questions bonus (sondage clients)' : null,
    d.commerce?.trim() ? `Commerce : ${d.commerce.trim()}` : null,
    d.siret?.trim() ? `SIRET : ${d.siret.trim()}` : null,
    (d.adresse?.trim() || d.ville?.trim()) ? `Adresse : ${[d.adresse?.trim(), [d.cp?.trim(), d.ville?.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ')}` : null,
    d.eventId ? `Event : ${d.eventId}` : null,
    d.animationNom?.trim() ? `Animation : ${d.animationNom.trim()}` : null,
    d.jeu ? `Jeu : ${d.jeu}` : null,
    (d.dateD || d.dateF) ? `Dates : ${d.dateD || '—'}${d.dateF ? ` → ${d.dateF}` : ''}` : null,
    d.dispo?.trim() ? `Meilleur moment pour appeler : ${d.dispo.trim()}` : null,
    `Pro : ${d.proId}`,
  ].filter(Boolean).join('\n')

  const { error } = await supabase.from('crm_retours').insert({
    enseigne: d.proNom || d.proId,
    contact_nom: d.contactNom.trim() || null,
    contact_tel: d.contactTel.trim() || null,
    contact_email: d.contactEmail.trim() || null,
    ...(d.ville?.trim() ? { ville: d.ville.trim() } : {}),
    ...(d.cp?.trim() ? { cp: d.cp.trim() } : {}),
    origine: 'pro-quiz-flowin',
    produit: 'Quiz réalisé par Flowin',
    etat: 'nouveau',
    note,
  })
  if (error) { console.error('[enregistrerDemandeQuiz]', error.message); return { ok: false, error: error.message } }
  return { ok: true }
}

/**
 * DEMANDE D'IMPRESSION DU KIT PHYSIQUE (configurateur, 10/11/2026) : envoyée à Flowin
 * même quand PAIEMENT_ACTIF=false, par la même file que la demande de quiz (crm_retours,
 * origine « pro-kit-physique »), avec coordonnées, SIRET, adresse et nombre de boutiques.
 */
export async function enregistrerDemandeKit(d: {
  proId: string; proNom: string; nbBoutiques: number
  contactNom: string; contactTel: string; contactEmail: string
  siret?: string; adresse?: string; cp?: string; ville?: string
  eventId?: string | null; animationNom?: string
}): Promise<{ ok: boolean; error?: string }> {
  const nb = Math.max(1, Math.round(d.nbBoutiques || 1))
  const note = [
    `Impression du kit physique : ${nb} boutique${nb > 1 ? 's' : ''} (support de caisse, 3 affiches, 3 macarons par boutique)`,
    d.proNom.trim() ? `Commerce : ${d.proNom.trim()}` : null,
    d.siret?.trim() ? `SIRET : ${d.siret.trim()}` : null,
    (d.adresse?.trim() || d.ville?.trim()) ? `Adresse : ${[d.adresse?.trim(), [d.cp?.trim(), d.ville?.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ')}` : null,
    d.eventId ? `Event : ${d.eventId}` : null,
    d.animationNom?.trim() ? `Animation : ${d.animationNom.trim()}` : null,
    `Pro : ${d.proId}`,
  ].filter(Boolean).join('\n')
  const { error } = await supabase.from('crm_retours').insert({
    enseigne: d.proNom || d.proId,
    contact_nom: d.contactNom.trim() || null,
    contact_tel: d.contactTel.trim() || null,
    contact_email: d.contactEmail.trim() || null,
    ...(d.ville?.trim() ? { ville: d.ville.trim() } : {}),
    ...(d.cp?.trim() ? { cp: d.cp.trim() } : {}),
    origine: 'pro-kit-physique',
    produit: 'Impression du kit physique',
    etat: 'nouveau',
    note,
  })
  if (error) { console.error('[enregistrerDemandeKit]', error.message); return { ok: false, error: error.message } }
  return { ok: true }
}

/**
 * PROPOSITION DE SUPER EVENT A FLOWIN (Romain, 29/10) : un pro ne cree pas de
 * super event, il en demande la creation. Meme file que la demande de quiz
 * (crm_retours, origine dediee) : elle arrive dans le CRM des retours du SA.
 */
export async function enregistrerDemandeSuperEvent(d: {
  proId: string; proNom: string; nom: string; dates: string; description: string
  contactNom: string; contactTel: string; contactEmail: string
}): Promise<{ ok: boolean; error?: string }> {
  const note = [
    `Super event proposé : ${d.nom.trim() || '—'}`,
    d.dates.trim() ? `Période souhaitée : ${d.dates.trim()}` : null,
    d.description.trim() ? `Projet : ${d.description.trim()}` : null,
    `Pro : ${d.proId}`,
  ].filter(Boolean).join('\n')
  const { error } = await supabase.from('crm_retours').insert({
    enseigne: d.proNom || d.proId,
    contact_nom: d.contactNom.trim() || null,
    contact_tel: d.contactTel.trim() || null,
    contact_email: d.contactEmail.trim() || null,
    origine: 'pro-demande-super-event',
    produit: 'Création d’un super event',
    etat: 'nouveau',
    note,
  })
  if (error) { console.error('[enregistrerDemandeSuperEvent]', error.message); return { ok: false, error: error.message } }
  return { ok: true }
}

/** 13/12 : delai de retour du quiz Flowin tel que CHOISI par le pro (jamais un delai fixe). Vide si inconnu. */
export function retourQuizFlowin(delai: string | null | undefined): string {
  const d = String(delai || '').toLowerCase()
  if (!d) return 'retour sous 1 semaine'
  if (d.indexOf('urgent') >= 0) return 'retour en urgence'
  if (d.indexOf('date') >= 0) return 'retour à la date que vous avez indiquée'
  return `retour ${d.replace(/^sous/, 'sous')}`
}
