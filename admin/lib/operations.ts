/**
 * OPERATIONS D UN PRO — la brique commune du rangement par event / super event.
 *
 * Romain, repete plusieurs fois (handoff du 14/09, §3) : « Un pro a plusieurs
 * events et super events. Rien ne s affiche a plat. »
 *
 * Chaque ecran qui parle d un pro (les six onglets de la fiche pro SA, et le
 * dashboard pro) part de la LISTE COMPLETE des events du pro et affiche UN
 * BLOC PAR OPERATION, titre nom + date, trie par date decroissante :
 *   - une operation « super » = un super event ; elle regroupe toutes les
 *     stations que le pro y tient (Charvolin : NDS 2026, Fetes du Haut Pays) ;
 *   - une operation « event » = un event autonome du pro (sans super event).
 * Une operation sans donnees affiche son vide SOUS SON PROPRE TITRE.
 *
 * Cause racine traitee : ces onglets etaient delegues a PartenaireDrawer, filtre
 * sur `partenaire_id` -- une seule operation. D ou « 0 lot » a cote d un badge
 * « 5 stations ». Ici on part des events du pro, jamais d une fiche partenaire.
 *
 * Tout est lu dans les tables qui font foi (verifie le 16/09) :
 *   lots engages sur un super event  partenaires.lots (quantite) -- 59 lots NDS
 *   lots d un event / d une station  table `lots` (event_id)
 *   stock physique                   lots_stock (partenaire)
 *   gagnants                         tirages (super_event_id / event_id)
 *   contrat                          bons_commande + factures, champs partenaire
 *
 * Aucun appel ne passe par `find(e => e.super_event_id)` : l operation est
 * toujours designee explicitement (famille D de l audit).
 */
import { supabase, supabaseVivant, lectureDirectePossible } from './supabase'
import { rpcAbsente } from './rpcRepli'
import { lireFichePro } from './proFiche'
import type { FlowinEvent } from './types'
import { aujourdhuiParis } from './etatAnimation'

/* ── Gabarit marque blanche : jamais une operation (famille B) ─────────────── */

/** Le super event gabarit. Romain : « gabarit, jamais une operation ». */
export const GABARIT_SE_ID = 'se-master-superevent'

/** true si l event appartient au gabarit master (22 events en base au 14/09). */
export function estGabarit(e: { super_event_id?: string | null } | null | undefined): boolean {
  return !!e && e.super_event_id === GABARIT_SE_ID
}

/** Retire le gabarit d une liste d events. Filtre unique, a utiliser partout. */
export function sansGabarit<T extends { super_event_id?: string | null }>(liste: T[] | null | undefined): T[] {
  return (liste ?? []).filter(e => !estGabarit(e))
}

/** Donnée de test (recette automatique E2E, audits) : jamais affichée comme une vraie opération
 *  dans les vues Super Admin. Repère : identifiants `ev-test-*`, `se-test-*`, pros `pro-test-*`. */
export function estTest(e: { id?: string | null; pro_id?: string | null; super_event_id?: string | null } | null | undefined): boolean {
  if (!e) return false
  const id = String(e.id ?? ''), pro = String(e.pro_id ?? ''), se = String(e.super_event_id ?? '')
  return id.indexOf('ev-test-') === 0 || id.indexOf('se-test-') === 0 || pro.indexOf('pro-test-') === 0 || se.indexOf('se-test-') === 0
}

/** Vraies opérations seulement : ni gabarit, ni données de test. */
export function operationsReelles<T extends { id?: string | null; pro_id?: string | null; super_event_id?: string | null }>(liste: T[] | null | undefined): T[] {
  return (liste ?? []).filter(e => !estGabarit(e) && !estTest(e))
}

/** Retire le gabarit d une liste de super events. */
export function superEventsReels<T extends { id: string }>(liste: T[] | null | undefined): T[] {
  return (liste ?? []).filter(s => s.id !== GABARIT_SE_ID && s.id.indexOf('se-test-') !== 0)
}

/**
 * Le super event affiche par defaut sur un ecran du Super Admin (lots,
 * resultats, CRM…). Jamais un identifiant ecrit en dur.
 * Ordre : celui de l URL (?se=) s il existe ; sinon celui qui se joue
 * aujourd hui ; sinon le plus recent termine (il a des resultats a montrer,
 * un super event a venir affiche un ecran vide pris pour une panne) ; sinon
 * le plus recent tout court. Gabarit et donnees de test exclus.
 */
export function superEventInitial<T extends { id: string; status?: string | null; date_d?: string | null; date_f?: string | null }>(
  liste: T[] | null | undefined, seUrl?: string | null, aujourdhui: string = new Date().toISOString().slice(0, 10),
): string {
  const tous = liste ?? []
  if (seUrl && tous.some(s => s.id === seUrl)) return seUrl
  const reels = superEventsReels(tous).slice().sort((a, b) => String(b.date_d ?? '').localeCompare(String(a.date_d ?? '')))
  const enCours = reels.find(s => s.status === 'live' || (!!s.date_d && !!s.date_f && s.date_d.slice(0, 10) <= aujourdhui && aujourdhui <= s.date_f.slice(0, 10)))
  if (enCours) return enCours.id
  const termine = reels.find(s => s.status === 'past')
  return (termine ?? reels[0])?.id ?? ''
}

/* ── Libelles des modules (famille A) ──────────────────────────────────────── */

const MODULES: Record<string, { nom: string }> = {
  nds2026: { nom: 'Quiz + bonus' },
  quiz: { nom: 'Quiz' },
  quizmaster: { nom: 'Quiz Master' },
  quizsolo: { nom: 'Quiz Solo' },
  spin: { nom: 'Roue' },
  tombola: { nom: 'Tombola' },
  vote: { nom: 'Vote' },
  paques: { nom: 'Chasse aux œufs' },
}

/** Nom lisible d un module. `nds2026` -> « Quiz + bonus ». */
export function libelleModule(m: string | null | undefined): string {
  if (!m) return '—'
  return MODULES[m]?.nom ?? m
}

/* ── Dates ─────────────────────────────────────────────────────────────────── */

export function libelleDates(d: string | null | undefined, f: string | null | undefined): string {
  if (!d) return 'sans date'
  const o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
  const fmt = (x: string) => new Date(`${x}T12:00:00`).toLocaleDateString('fr-FR', o)
  return f && f !== d ? `${fmt(d)} → ${fmt(f)}` : fmt(d)
}

/* ── Le decoupage ──────────────────────────────────────────────────────────── */

export interface SuperEventRef {
  id: string; nom: string; date_d: string | null; date_f: string | null; status?: string | null
}

export interface Operation {
  /** 'se:<id>' ou 'ev:<id>' -- cle React stable. */
  cle: string
  type: 'super' | 'event'
  /** id du super event, ou de l event autonome. */
  id: string
  nom: string
  dateD: string | null
  dateF: string | null
  status: string | null
  /** Les events du pro dans cette operation (un seul pour un event autonome). */
  stations: FlowinEvent[]
}

/** 13/12 : une animation programmee reste « upcoming » avant son debut et passe « live » des le jour J (sans attendre une mise a jour en base). */
export function statutSelonDates(status: string | null | undefined, dateD: string | null | undefined, dateF: string | null | undefined, aujourdhui: string = aujourdhuiParis()): string | null {
  const st = status ?? null
  const d = dateD ? String(dateD).slice(0, 10) : ''
  const f = dateF ? String(dateF).slice(0, 10) : ''
  if (st === 'upcoming' && d && d <= aujourdhui && !(f && f < aujourdhui)) return 'live'
  if (st === 'live' && d && d > aujourdhui) return 'upcoming'
  return st
}

type EvMin = Pick<FlowinEvent, 'id' | 'nom' | 'date_d' | 'date_f' | 'status' | 'super_event_id'> & Partial<FlowinEvent>

/**
 * Regroupe les events d un pro en operations. Le gabarit est exclu.
 * Tri : date de debut decroissante, les operations sans date en dernier.
 */
export function grouperOperations(events: EvMin[], supers: SuperEventRef[]): Operation[] {
  const ops = new Map<string, Operation>()
  sansGabarit(events).forEach(e => {
    if (e.super_event_id) {
      const cle = `se:${e.super_event_id}`
      let op = ops.get(cle)
      if (!op) {
        const se = supers.find(s => s.id === e.super_event_id)
        op = {
          cle, type: 'super', id: e.super_event_id,
          nom: se?.nom ?? e.super_event_id,
          dateD: se?.date_d ?? e.date_d ?? null,
          dateF: se?.date_f ?? e.date_f ?? null,
          status: se?.status ?? null,
          stations: [],
        }
        ops.set(cle, op)
      }
      op.stations.push(e as FlowinEvent)
    } else {
      ops.set(`ev:${e.id}`, {
        cle: `ev:${e.id}`, type: 'event', id: e.id,
        nom: e.nom || e.id, dateD: e.date_d ?? null, dateF: e.date_f ?? null,
        status: statutSelonDates(e.status, e.date_d, e.date_f), stations: [e as FlowinEvent],
      })
    }
  })
  return Array.from(ops.values()).sort((a, b) => {
    if (!a.dateD && !b.dateD) return a.nom.localeCompare(b.nom, 'fr')
    if (!a.dateD) return 1
    if (!b.dateD) return -1
    return b.dateD.localeCompare(a.dateD)
  })
}

/* ── Les donnees par operation ─────────────────────────────────────────────── */

export interface LotOperation {
  id: string
  nom: string
  emoji: string | null
  valeur: number | null
  quantite: number
  conditions: string | null
  /** Referentiel 29 : un lot vit dans la table `lots`, sur sa station, que
   *  l operation soit un event ou un super event. */
  source: 'station'
  stationNom: string | null
  /** Stock physique de ce lot (lots_stock.lot_id), null si non gere en stock. */
  stock: { total: number; dispo: number } | null
}

export interface GagnantOperation {
  id: number
  /** Identifiant du joueur gagnant (tirage : un joueur deja gagnant n est pas retire). */
  joueurId?: string | null
  joueurNom: string | null
  joueurEmail: string | null
  joueurTel: string | null
  lotNom: string | null
  lotValeur: number | null
  ticketCode: string | null
  retraitToken: string | null
  /** a_confirmer : tire, pas encore appele (SA) · confirme : appele · retire : lot remis. */
  etat: EtatTirage
  date: string | null
  /** Referentiel 10 : date et heure de remise du lot (validation en caisse). */
  retireAt: string | null
  superEventId: string | null
  eventId: string | null
  /** Le lot a-t-il reellement ete decompte du stock unitaire (lots_stock.utilise,
   *  pose par valider_lot au scan PIN) ? Distinct de `etat === 'retire'` : un
   *  gain peut etre marque "remis" a la main (bouton « Marquer remis sans PIN »,
   *  GagnantsClient) sans jamais passer par la validation qui destocke -- les
   *  deux peuvent diverger (Romain, 20/10 : « il manque un statut celui de lot
   *  destocke ou en stock »). null si ce lot n a pas de stock unitaire suivi
   *  (quantite declarative uniquement) : la question ne s applique pas. */
  stockDestocke: boolean | null
  /** Validite du lot gagne (sql/2026-11-10-tickets-animation.sql : tirages.valable_jusqu_au) ;
   *  repli : date de fin de l operation. */
  valableJusquAu?: string | null
  /** Billet offert a un ami par le gagnant (tirages.offert_le, meme SQL). */
  offertLe?: string | null
  /** Date du dernier email de relance envoye -- Romain (21/10) : « il manque
   *  la sélection de ceux que l'on veut voir, qui sont ceux qui sont
   *  relancés ou à relancer ». Rempli par marquerRelance() au clic sur
   *  Relancer, jamais par le joueur. */
  relanceEnvoyeeAt: string | null
}

/** Enregistre qu une relance vient d etre envoyee a ce gagnant -- appele par
 *  CHAQUE bouton Relancer de l app (SA, pro, modal globale), pour que la
 *  liste des gagnants puisse filtrer "à relancer" / "déjà relancés" sans
 *  dependre d un etat garde en memoire le temps d une seule session. */
export async function marquerRelance(tirageId: number): Promise<void> {
  const { error } = await supabase.from('tirages').update({ relance_envoyee_at: new Date().toISOString() }).eq('id', tirageId)
  if (error) console.error('[marquerRelance]', error.message)
}

export type EtatTirage = 'a_confirmer' | 'confirme' | 'retire' | 'annule'

/** Source UNIQUE de l etat a 3 valeurs d un tirage -- ne jamais recalculer
 *  ailleurs (audit UX du 20/10 : au moins 2 ecrans divergeaient, l un d eux,
 *  EventDrawer, perdait meme la distinction a_confirmer/confirme en lisant
 *  directement `tirages.statut` au lieu de deriver l etat comme ici).
 *  Un gain d event autonome (tirage du pro, gain immediat) n attend pas
 *  d appel du SA : il est confirme d emblee. Seul le super event passe par
 *  « a confirmer » (tirage pilote par le SA). */
export function etatTirage(t: { statut?: string | null; retire_at?: string | null; notifie_at?: string | null; super_event_id?: string | null }): EtatTirage {
  /* Un tirage annule n est jamais « remis », meme si retire_at a ete renseigne
     avant l annulation : on teste le statut AVANT retire_at. */
  if (t.statut === 'annule') return 'annule'
  if (t.retire_at) return 'retire'
  if (t.notifie_at || !t.super_event_id) return 'confirme'
  return 'a_confirmer'
}

/** Libelles courts, identiques partout (fiche pro, fiche event, fiche joueur,
 *  liste Gagnants). « Retiré » (precedemment unifie ici) prete a confusion :
 *  Romain (21/10) le lit comme « retire du tirage, redistribue a quelqu un
 *  d autre » (un re-tirage suite a un gagnant injoignable), alors que l etat
 *  veut dire « billet scanne, lot remis en boutique ». « Utilisé » ne porte
 *  pas cette double lecture. */
export const LIBELLE_ETAT_TIRAGE: Record<EtatTirage, string> = {
  a_confirmer: 'À appeler', confirme: 'Confirmé', retire: 'Utilisé', annule: 'Annulé',
}

export interface ContratOperation {
  offre: string | null
  montant: number | null
  paiementMode: string | null
  statutPaiement: string | null
  factureEmise: boolean | null
  bonId: string | null
  bonStatut: string | null
  bonMontantTtc: number | null
  factureNumero: string | null
  dateEmission: string | null
  /** 'commerce' : paiement porte par la fiche commerce (partenaires) ;
   *  'station' : paiement porte par l event / la station (events.paiement_statut). */
  source: 'commerce' | 'station'
  /** Referentiel 41 : tous les bons de l operation, chacun avec sa facture.
   *  jetonBon/jetonFacture : acces public lecture seule sans session admin
   *  (sql/2026-09-19-acces-public-bon-facture.sql) -- null tant que la
   *  migration n est pas appliquee en prod. */
  bons: { id: string; statut: string | null; montantTtc: number | null; date: string | null; factureNumero: string | null; jetonBon: string | null; jetonFacture: string | null }[]
}

export interface DonneesOperation extends Operation {
  lots: LotOperation[]
  /** Stock physique de l operation (referentiel 43) : les codes de lots_stock
   *  rattaches aux lots de ses stations. null si aucun lot n est gere en stock. */
  stock: { total: number; dispo: number } | null
  gagnants: GagnantOperation[]
  contrat: ContratOperation | null
}

export interface PartenaireMin {
  id: string; nom: string; email: string | null; super_event_id: string | null
  /* PIN caisse : plus ici (10/12/2026). Lu dans le navigateur par lib/pinCommerce.ts (session exigée). */
  lots: unknown
  offre: string | null; montant_sponsoring: number | null; paiement_mode: string | null
  statut_paiement: string | null; facture_emise: boolean | null
}

export interface OperationsPro {
  proId: string
  proNom: string | null
  proEmail: string | null
  partenaire: PartenaireMin | null
  operations: DonneesOperation[]
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/* Sécurité pros (21/11) : la table `pros` n'est plus lisible en anonyme. Rendu serveur (sans session) : fiche
   publique par RPC, sans e-mail. Navigateur : la même RPC, plus l'e-mail lu avec la session du pro
   (politique pros_self_select ; null sans session). RPC absente : ancien accès direct. */
async function ficheProOperations(db: typeof supabase, proId: string): Promise<{ id: string; nom: string | null; email: string | null; partenaire_id: string | null } | null> {
  const { fiche, repli } = await lireFichePro(proId, db)
  if (repli) {
    const { data } = await db.from('pros').select('id,nom,email,partenaire_id').eq('id', proId).maybeSingle()
    return (data ?? null) as { id: string; nom: string | null; email: string | null; partenaire_id: string | null } | null
  }
  if (!fiche) return null
  let email: string | null = null
  if (typeof window !== 'undefined') {
    const r = await db.from('pros').select('email').eq('id', proId).maybeSingle()
    email = (r.data as { email: string | null } | null)?.email ?? null
  }
  return { id: fiche.id, nom: fiche.nom, email, partenaire_id: fiche.partenaire_id }
}

/**
 * Charge tout ce qu il faut pour les blocs d un pro, en une fois.
 * Utilisable cote serveur (pages /pro) comme cote client (fiche SA) : meme
 * client supabase anon.
 */
export async function fetchOperationsPro(proId: string): Promise<OperationsPro> {
  /* 20/11 (E2E prod) : le « Data Cache » de Next servait au rendu serveur une liste perimee (vide pour un pro
     tout juste inscrit : son animation creee n'apparaissait pas dans « Mes animations »). Cote serveur : no-store. */
  const db = typeof window === 'undefined' ? supabaseVivant : supabase
  const vide: OperationsPro = { proId, proNom: null, proEmail: null, partenaire: null, operations: [] }
  if (!proId) return vide

  const [{ data: pro }, { data: evs }, { data: ses }] = await Promise.all([
    ficheProOperations(db, proId).then(data => ({ data })),
    db.from('events')
      .select('id,pro_id,nom,module,status,date_d,date_f,super_event_id,participants,cfg,paiement_statut,created_at')
      .eq('pro_id', proId),
    db.from('super_events').select('id,nom,date_d,date_f,status'),
  ])
  /* La fiche `pros` elle-meme peut echouer a charger (ligne isolee, latence,
     etc.) sans que ca signifie qu il n y a aucune operation : les events
     (`evs`) sont deja charges dans le meme Promise.all, independamment de ce
     lookup. Avant, un echec de CE SEUL lookup faisait jeter tout le reste et
     afficher a tort « aucun event ni super event pour ce compte » a un pro
     qui a pourtant bien des stations (Romain, 20/10 : le badge « Ses stations »
     et l onglet Gagnants se contredisaient sur le meme pro). */
  const partenaireId = pro ? (pro as { partenaire_id: string | null }).partenaire_id : null

  const ops = grouperOperations((evs ?? []) as EvMin[], (ses ?? []) as SuperEventRef[])
  const evIds = ops.flatMap(o => o.stations.map(s => s.id))
  const seIds = ops.filter(o => o.type === 'super').map(o => o.id)

  /* Sécurité joueurs partie C (19/11) : rendu serveur sans session -> gagnants par RPC, SANS
     coordonnées ni jeton (les écrans clients rechargent la liste complète avec la session pro).
     Repli direct si la RPC est absente. Dans le navigateur : lecture directe (session pro). */
  /* « serveur » = pas de lecture directe possible : rendu serveur, OU navigateur sans session
     (pro arrivé par lien). Avant, le navigateur sans session relisait les tables fermées et
     remplaçait gagnants et parties par du vide. */
  const serveur = !(await lectureDirectePossible())
  const tirRpc = serveur ? await db.rpc('pro_tirages_operation', { p_pro_id: proId }) : null
  const tirViaRpc = !!tirRpc && !rpcAbsente(tirRpc.error)
  const [partRes, lotsRes, tirSeRes, tirEvRes, stockRes, bonsRes] = await Promise.all([
    partenaireId
      ? db.from('partenaires')
        .select('id,nom,email,super_event_id,lots,offre,montant_sponsoring,paiement_mode,statut_paiement,facture_emise')
        .eq('id', partenaireId).maybeSingle()
      : Promise.resolve({ data: null }),
    evIds.length
      ? db.from('lots').select('id,event_id,titre,nom,emoji,valeur,valeur_euros,quantite,conditions').in('event_id', evIds)
      : Promise.resolve({ data: [] }),
    partenaireId && seIds.length && !tirViaRpc
      ? db.from('tirages')
        .select('id,joueur_id,joueur_nom,joueur_email,joueur_tel,lot_nom,lot_valeur,ticket_code,retrait_token,notifie_at,retire_at,relance_envoyee_at,created_at,super_event_id,event_id,statut,type')
        .eq('partenaire_id', partenaireId).in('super_event_id', seIds).neq('statut', 'annule').eq('type', 'grand')
      : Promise.resolve({ data: [] }),
    tirViaRpc ? Promise.resolve({ data: (tirRpc?.data ?? []) as Record<string, unknown>[] })
    : evIds.length
      ? db.from('tirages')
        .select('id,joueur_id,joueur_nom,joueur_email,joueur_tel,lot_nom,lot_valeur,ticket_code,retrait_token,notifie_at,retire_at,relance_envoyee_at,created_at,super_event_id,event_id,statut,type')
        .in('event_id', evIds).neq('statut', 'annule')
      : Promise.resolve({ data: [] }),
    evIds.length
      ? db.from('lots').select('id').in('event_id', evIds)
        .then(async r => {
          const lotIds = ((r.data ?? []) as { id: string }[]).map(x => x.id)
          if (!lotIds.length) return { data: [] }
          return db.from('lots_stock').select('id,lot_id,utilise,attribue_a').in('lot_id', lotIds)
        })
      : Promise.resolve({ data: [] }),
    /* Bons : ceux du commerce, et ceux rattaches aux events du pro (event_id).
       `jeton_public` (sql/2026-09-19-acces-public-bon-facture.sql) permet un
       lien de consultation sans session admin -- colonne pas encore garantie
       en prod tant que la migration n est pas appliquee (cette session n a
       pas d acces a la base flowin-events) : repli sans elle si la colonne
       n existe pas encore, pour ne jamais casser la liste des bons en
       attendant. */
    (async () => {
      const filtre = [
        partenaireId ? `partenaire_id.eq.${partenaireId}` : '',
        evIds.length ? `event_id.in.(${evIds.map(i => `"${i}"`).join(',')})` : '',
      ].filter(Boolean).join(',') || 'id.eq.__aucun__'
      const avecJeton = await db.from('bons_commande')
        .select('id,super_event_id,event_id,partenaire_id,montant_ttc,statut,created_at,jeton_public')
        .or(filtre).order('created_at', { ascending: false })
      if (!avecJeton.error) return avecJeton
      return db.from('bons_commande')
        .select('id,super_event_id,event_id,partenaire_id,montant_ttc,statut,created_at')
        .or(filtre).order('created_at', { ascending: false })
    })(),
  ])

  /* Parties reelles, comptees dans `participations` : la colonne
     events.participants n est pas tenue a jour (restait a 0). */
  const cRpc = serveur && evIds.length ? await db.rpc('pro_participations_comptes', { p_event_ids: evIds }) : null
  const comptes: [string, number][] = cRpc && !rpcAbsente(cRpc.error)
    ? evIds.map(id => [id, Number(((cRpc.data ?? []) as { event_id: string; n: number }[]).find(x => x.event_id === id)?.n ?? 0)] as [string, number])
    : await Promise.all(evIds.map(id =>
    db.from('participations').select('id', { count: 'exact', head: true }).eq('event_id', id)
      .then(r => [id, r.count ?? 0] as [string, number])))
  const partiesDe = new Map<string, number>(comptes)
  ops.forEach(o => o.stations.forEach(st => {
    const n = partiesDe.get(st.id)
    if (n !== undefined) st.participants = n
  }))

  const partenaire = (partRes.data ?? null) as PartenaireMin | null
  const lotsTable = (lotsRes.data ?? []) as Record<string, unknown>[]
  const stock = (stockRes.data ?? []) as { lot_id: string | null; utilise: boolean | null; attribue_a: string | null }[]
  /* `attribue_a` n est pose (par valider_lot, au scan PIN) que sur l unite
     reellement destockee pour CE billet precis -- jamais sur une unite encore
     disponible. Sa cle est `ticket_code` (tirages.ticket_code), pas l id du
     tirage. */
  const ticketsDestockes = new Set(stock.filter(x => x.utilise && x.attribue_a).map(x => x.attribue_a as string))
  const stockDe = (lotIds: Set<string>) => {
    const l = stock.filter(x => x.lot_id && lotIds.has(x.lot_id))
    return l.length ? { total: l.length, dispo: l.filter(x => !x.utilise).length } : null
  }
  const bons = (bonsRes.data ?? []) as { id: string; super_event_id: string | null; event_id: string | null; montant_ttc: number | null; statut: string | null; created_at: string | null; jeton_public?: string | null }[]

  /* Tirages : dedoublonnes par id (un tirage d event pris dans un super event
     remonte dans les deux requetes). */
  const tirMap = new Map<number, Record<string, unknown>>()
  ;[...((tirSeRes.data ?? []) as Record<string, unknown>[]), ...((tirEvRes.data ?? []) as Record<string, unknown>[])]
    .forEach(t => tirMap.set(Number(t.id), t))
  const tirages: GagnantOperation[] = Array.from(tirMap.values()).map(t => ({
    id: Number(t.id),
    joueurId: (t.joueur_id as string) ?? null,
    joueurNom: (t.joueur_nom as string) ?? null,
    joueurEmail: (t.joueur_email as string) ?? null,
    joueurTel: (t.joueur_tel as string) ?? null,
    lotNom: (t.lot_nom as string) ?? null,
    lotValeur: num(t.lot_valeur),
    ticketCode: (t.ticket_code as string) ?? null,
    retraitToken: (t.retrait_token as string) ?? null,
    etat: etatTirage({ statut: (t.statut as string | null) ?? null, retire_at: t.retire_at as string | null, notifie_at: t.notifie_at as string | null, super_event_id: t.super_event_id as string | null }),
    date: t.created_at ? String(t.created_at).slice(0, 10) : null,
    retireAt: (t.retire_at as string) ?? null,
    relanceEnvoyeeAt: (t.relance_envoyee_at as string) ?? null,
    superEventId: (t.super_event_id as string) ?? null,
    eventId: (t.event_id as string) ?? null,
    /* Complete plus bas, par operation : il faut d abord savoir si LE LOT de
       ce gain a du stock unitaire suivi (op.lots[].stock) pour distinguer
       « en stock » de « non suivi ». */
    stockDestocke: null,
  }))
  /* Colonnes du SQL du 10/11 (validite, offert a un ami) : lecture separee,
     silencieuse tant que le SQL n est pas applique (la liste ne casse jamais). */
  if (tirViaRpc) {
    tirages.forEach(t => { const x = tirMap.get(t.id); if (x) { t.valableJusquAu = (x.valable_jusqu_au as string) ?? null; t.offertLe = (x.offert_le as string) ?? null } })
  } else if (tirages.length) {
    const opt = await db.from('tirages').select('id,valable_jusqu_au,offert_le').in('id', tirages.map(t => t.id))
    if (!opt.error) {
      const m = new Map<number, { valable_jusqu_au: string | null; offert_le: string | null }>()
      ;((opt.data ?? []) as { id: number; valable_jusqu_au: string | null; offert_le: string | null }[]).forEach(x => m.set(Number(x.id), x))
      tirages.forEach(t => { const x = m.get(t.id); if (x) { t.valableJusquAu = x.valable_jusqu_au; t.offertLe = x.offert_le } })
    }
  }
  tirages.sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')) || (a.lotNom ?? '').localeCompare(b.lotNom ?? '', 'fr'))

  /* Facture liee au bon le plus recent de chaque super event. Meme repli que
     bons_commande ci-dessus si `jeton_public` n existe pas encore sur
     `factures`. */
  const facturesParBon = new Map<string, { numero: string; date_emission: string | null; jeton_public?: string | null }>()
  if (bons.length) {
    let facs = (await db.from('factures')
      .select('numero,date_emission,client,jeton_public').in('client->>bon_id', bons.map(b => b.id))) as { data: unknown[] | null; error: unknown }
    if (facs.error) {
      facs = await db.from('factures')
        .select('numero,date_emission,client').in('client->>bon_id', bons.map(b => b.id))
    }
    ;((facs.data ?? []) as { numero: string; date_emission: string | null; client: { bon_id?: string } | null; jeton_public?: string | null }[])
      .forEach(f => { const b = f.client?.bon_id; if (b && !facturesParBon.has(b)) facturesParBon.set(b, f) })
  }

  const operations: DonneesOperation[] = ops.map(op => {
    const ids = new Set(op.stations.map(s => s.id))
    const nomStation = (id: string) => op.stations.find(s => s.id === id)?.nom ?? id
    const estSEduPartenaire = op.type === 'super' && !!partenaire && partenaire.super_event_id === op.id

    /* Lots : une seule source, la table `lots` (referentiel 29). Les
       engagements NDS (partenaires.lots) y ont ete recopies sur la station du
       commerce (sql/operation_unique_lot1.sql). */
    const lots: LotOperation[] = lotsTable.filter(l => ids.has(String(l.event_id))).map(l => {
      const id = String(l.id)
      return {
        /* `nom`, pas `titre` : confirme en base (20/10) que `tirages.lot_nom`
           est systematiquement ecrit depuis la colonne `nom` (100% des 58
           tirages reels), alors que `titre` en derive parfois sans le tiret
           cadratin (« 100 € de remise formation BSR » vs « ... — formation
           BSR ») -- un ancien import (Auto-Ecole de l'ARA) avait les deux
           colonnes desynchronisees. Priorise `titre` cassait l'appariement
           lot<->gagnant pour CES lots : "2 restants / 2" alors qu'un gagnant
           existait deja (Romain, 20/10 : « il y a marque quantite 2 [...]
           je pense qu'il y a confusion [...] soit il manque des gagnants,
           soit il y a une erreur »). */
        id, nom: String(l.nom ?? l.titre ?? 'Lot'), emoji: (l.emoji as string) ?? null,
        valeur: num(l.valeur_euros ?? l.valeur), quantite: num(l.quantite) ?? 1,
        conditions: (l.conditions as string) ?? null,
        source: 'station' as const, stationNom: op.type === 'super' ? nomStation(String(l.event_id)) : null,
        stock: stockDe(new Set([id])),
      }
    })

    const gagnants = tirages.filter(t =>
      (t.eventId && ids.has(t.eventId)) || (op.type === 'super' && t.superEventId === op.id))
      .map(t => {
        /* Meme appariement par NOM que lots<->gagnants ailleurs (ModalGererLots) :
           un tirage ne porte que lot_nom, jamais lot_id. */
        const lotCorresp = lots.find(l => l.nom === (t.lotNom ?? '').trim())
        const suivi = !!lotCorresp?.stock
        return { ...t, stockDestocke: suivi ? ticketsDestockes.has(t.ticketCode ?? '') : null, valableJusquAu: t.valableJusquAu ?? op.dateF ?? null }
      })

    /* Contrat (referentiel 41) : les bons de CETTE operation — rattaches a une
       de ses stations, ou au super event lui-meme pour le commerce. */
    const bonsOp = bons.filter(bn => (bn.event_id && ids.has(bn.event_id))
      || (op.type === 'super' && !bn.event_id && bn.super_event_id === op.id))
      .map(bn => {
        const f = facturesParBon.get(bn.id)
        return {
          id: bn.id, statut: bn.statut, montantTtc: num(bn.montant_ttc), date: bn.created_at ? String(bn.created_at).slice(0, 10) : null,
          factureNumero: f?.numero ?? null, jetonBon: bn.jeton_public ?? null, jetonFacture: f?.jeton_public ?? null,
        }
      })
    const bon = bonsOp[0] ?? null
    const fac = bon ? facturesParBon.get(bon.id) : undefined
    let contrat: ContratOperation | null = null
    if (estSEduPartenaire && partenaire) {
      contrat = {
        offre: partenaire.offre, montant: num(partenaire.montant_sponsoring),
        paiementMode: partenaire.paiement_mode, statutPaiement: partenaire.statut_paiement,
        factureEmise: partenaire.facture_emise,
        bonId: bon?.id ?? null, bonStatut: bon?.statut ?? null, bonMontantTtc: bon?.montantTtc ?? null,
        factureNumero: fac?.numero ?? null, dateEmission: fac?.date_emission ?? null,
        source: 'commerce',
        bons: bonsOp,
      }
    } else {
      const ps = op.stations.map(st => (st as unknown as { paiement_statut?: string | null }).paiement_statut ?? null).find(Boolean) ?? null
      contrat = {
        offre: null, montant: null, paiementMode: null, statutPaiement: ps, factureEmise: null,
        bonId: bon?.id ?? null, bonStatut: bon?.statut ?? null, bonMontantTtc: bon?.montantTtc ?? null,
        factureNumero: fac?.numero ?? null, dateEmission: fac?.date_emission ?? null,
        source: 'station',
        bons: bonsOp,
      }
    }

    return {
      ...op, lots, gagnants, contrat,
      stock: stockDe(new Set(lots.map(l => l.id))),
    }
  })

  return {
    proId,
    proNom: pro ? (pro as { nom: string | null }).nom ?? null : null,
    proEmail: pro ? (pro as { email: string | null }).email ?? null : null,
    partenaire,
    operations,
  }
}

/** Referentiel 10 : « remis le 12 juil. à 18:42 ». */
export function libelleRemise(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return `remis le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Referentiel 35 : sur un super event, les gagnants se lisent par station.
 *  Un gagnant sans station connue est range sous « Tirage de l operation ». */
export function gagnantsParStation(op: DonneesOperation): { cle: string; nom: string; gagnants: GagnantOperation[] }[] {
  if (op.type !== 'super') return [{ cle: op.id, nom: '', gagnants: op.gagnants }]
  const groupes = new Map<string, { cle: string; nom: string; gagnants: GagnantOperation[] }>()
  op.stations.forEach(s => groupes.set(s.id, { cle: s.id, nom: s.nom ?? s.id, gagnants: [] }))
  const sans = { cle: '_op', nom: 'Tirage de l’opération', gagnants: [] as GagnantOperation[] }
  op.gagnants.forEach(g => {
    const grp = g.eventId ? groupes.get(g.eventId) : undefined
    if (grp) grp.gagnants.push(g); else sans.gagnants.push(g)
  })
  const l = Array.from(groupes.values()).filter(x => x.gagnants.length)
  if (sans.gagnants.length) l.push(sans)
  return l
}

/* ── Tracking d une operation ──────────────────────────────────────────────── */

export interface StationSuivi {
  event_id: string; station: string; flashs: number; physique: number; digital: number
  parties: number; joueurs: number; rejoue: number; heure_pic: number | null
}
/** Stats uniformes (RPC operation_stats). Romain, 16/09 : rejoue = les deux
 *  (meme jour ET d un jour a l autre) ; pic = les deux (heure ET jour). */
export interface StatsOperation {
  parties: number
  joueurs: number
  rejoue_meme_jour: number
  rejoue_autre_jour: number
  pic_heure: { heure: number; parties: number } | null
  pic_jour: { jour: string; parties: number } | null
  par_heure: { heure: number; parties: number }[]
  par_jour: { jour: string; parties: number }[]
  sexe: { valeur: string; n: number }[]
  age: { valeur: string; n: number }[]
  /** Referentiel 22 : 8 premiers codes postaux, le reste en « Autres ». */
  code_postal?: { valeur: string; n: number }[]
}

export interface SuiviOperation {
  /** Referentiel 31 : sur un super event, les chiffres de TOUTE l operation
   *  (toutes stations), en plus de ceux des stations du pro. */
  global?: StatsOperation | null
  stations: StationSuivi[]
  totaux: { flashs: number; physique: number; digital: number; parties: number; joueurs: number; rejoue: number }
  stats: StatsOperation | null
}

/**
 * Tracking d une operation, borne aux stations du pro.
 * Super event : station_tracking(se, pro) -- periode officielle de l operation.
 * Event autonome : evenement_tracking([id]) -- tout son historique.
 */
export async function fetchSuiviOperation(op: Operation, proId: string): Promise<SuiviOperation | null> {
  const db = typeof window === 'undefined' ? supabaseVivant : supabase
  const ids = op.stations.map(s => s.id)
  const toutesStations = async (): Promise<StatsOperation | null> => {
    if (op.type !== 'super') return null
    const { data: evs } = await db.from('events').select('id').eq('super_event_id', op.id)
    const tous = ((evs ?? []) as { id: string }[]).map(e => e.id)
    if (!tous.length) return null
    const { data: g } = await db.rpc('operation_stats', { p_events: tous, p_se: op.id })
    return (g as StatsOperation) ?? null
  }
  const [{ data, error }, st, global] = await Promise.all([
    op.type === 'super'
      ? db.rpc('station_tracking', { p_se: op.id, p_pro: proId, p_partenaire: null, p_jour: null, p_tout: false })
      : db.rpc('evenement_tracking', { p_events: ids }),
    db.rpc('operation_stats', { p_events: ids, p_se: op.type === 'super' ? op.id : null }),
    toutesStations(),
  ])
  if (error) { console.error('[fetchSuiviOperation]', error.message); return null }
  if (st.error) console.error('[fetchSuiviOperation] stats', st.error.message)
  if (!data) return null
  return { ...(data as Omit<SuiviOperation, 'stats'>), stats: (st.data as StatsOperation) ?? null, global }
}

/* ── Libelles d etat ───────────────────────────────────────────────────────── */

/** Statut d un bon de commande, en clair. Un bon dont la facture existe n est plus un brouillon. */
export function libelleStatutBon(statut: string | null | undefined, factureNumero?: string | null): string {
  const s = (statut ?? '').toLowerCase()
  if (s === 'signe' || s === 'signé' || s === 'valide') return 'Signé'
  if (factureNumero) return 'Facturé'
  if (s === 'envoye' || s === 'envoyé') return 'Envoyé'
  if (s === 'brouillon') return 'Brouillon'
  if (s === 'annule' || s === 'annulé') return 'Annulé'
  return 'Non renseigné'
}

/** Paiement en clair. Sans donnee exploitable : « Non renseigné » (on ne devine pas). */
export function libellePaiement(statut: string | null | undefined): 'Payé' | 'En attente' | 'Virement déclaré' | 'Non renseigné' {
  const s = (statut ?? '').toLowerCase()
  if (s === 'valide' || s === 'paye' || s === 'payee') return 'Payé'
  if (s === 'en_attente' || s === 'attente' || s === 'pending') return 'En attente'
  if (s === 'declare') return 'Virement déclaré'
  return 'Non renseigné'
}

export function libelleStatut(s: string | null | undefined): string {
  switch (s) {
    case 'live': return 'En cours'
    case 'upcoming': return 'À venir'
    case 'past': return 'Terminé'
    case 'archived': return 'Archivé'
    case 'pending': return 'En attente de paiement'
    default: return s || '—'
  }
}
