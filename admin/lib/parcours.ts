import { supabase, supabaseVivant } from './supabase'
import { generateTicket } from './ticket'
import { preparerBanquesJoueur } from './banquesModeles/resoudre'
import type { TicketPrefix } from './types'
import type { FlowinEvent, FlowinLot, FlowinPartenaire } from './types'

/* ── Types communs parcours ── */
export interface ParcoursBanque {
  id: string
  nom: string
  questions: QuizQuestion[]
}

export interface QuizQuestion {
  id: string
  type: 'qcm'
  texte: string
  options: string[]
  bonne: number
  points?: number
  explication?: string
}

export interface BonusQuestion {
  id: string
  type: 'single' | 'multi'
  label: string
  options: { val: string; label: string }[]
}

export interface ParcoursPageData {
  ev: FlowinEvent | null
  lots: FlowinLot[]
  partenaires: FlowinPartenaire[]
  banques: ParcoursBanque[]
}

/* ── Fetch partagé server-side ── */
export async function fetchParcoursData(evId: string): Promise<ParcoursPageData> {
  const [evRes, lotsRes] = await Promise.all([
    supabaseVivant.from('events').select('*').eq('id', evId).single(),
    supabaseVivant.from('lots').select('*').eq('event_id', evId),
  ])
  const ev = evRes.data as FlowinEvent | null
  const lots = (lotsRes.data ?? []) as FlowinLot[]

  const cfg = (ev?.cfg ?? {}) as Record<string, unknown>

  /* Partenaires — option 1 : tous les partenaires du super-event de la station (sur toutes les stations).
     Repli sur cfg.partenaires (liste curée) si l'event n'a pas de super-event. */
  const seId = ((ev as unknown) as { super_event_id?: string } | null)?.super_event_id
  let partenaires: FlowinPartenaire[] = []
  if (seId) {
    const { data } = await supabaseVivant
      .from('partenaires')
      .select('id,nom,emoji,description,promo_text,site_web,url,instagram,facebook,image_url,lots,actif,ordre,tel,contact,ville,adresse')
      .eq('super_event_id', seId)
      .order('ordre', { ascending: true, nullsFirst: false })
      .order('nom', { ascending: true })
    partenaires = ((data ?? []) as FlowinPartenaire[]).filter(p => p.actif !== false)
  } else {
    const partIds = (cfg.partenaires ?? []) as string[]
    if (partIds.length) {
      const { data } = await supabaseVivant
        .from('partenaires')
        .select('id,nom,emoji,description,promo_text,site_web,url,instagram,facebook,image_url,lots,actif,tel,contact,ville,adresse')
        .in('id', partIds)
      partenaires = ((data ?? []) as FlowinPartenaire[]).filter(p => p.actif !== false)
    }
  }

  /* Jeu propre du partenaire (Romain, 28/10) : un commerce listé comme
     partenaire sponsor ICI peut AUSSI être un pro qui fait tourner sa
     propre opération ailleurs (pros.partenaire_id -> events.pro_id, event
     live). Relation réelle, jamais inventée -- si aucun partenaire n'a ce
     lien aujourd'hui, la boucle ci-dessous ne pose aucune valeur et
     jeu_event_id reste undefined partout, sans rien afficher côté joueur. */
  if (partenaires.length) {
    /* Sécurité pros (21/11) : `pros` n'est plus lisible en anonyme. La RPC jeux_propres_partenaires rend, par
       partenaire, l'animation en ligne de son pro (identifiant + jeu), sans jamais exposer le pro. RPC absente :
       ancien accès direct. */
    const ids = partenaires.map(p => p.id)
    const jp = await supabaseVivant.rpc('jeux_propres_partenaires', { p_partenaire_ids: ids }, { get: true })
    if (!jp.error) {
      const jeuParPart = new Map(((jp.data ?? []) as { partenaire_id: string; event_id: string; module: string }[]).map(j => [j.partenaire_id, j]))
      partenaires = partenaires.map(p => {
        const j = jeuParPart.get(p.id)
        return j ? { ...p, jeu_event_id: j.event_id, jeu_module: j.module } : p
      })
    } else if (rpcAbsente(jp.error)) {
      const { data: prosData } = await supabaseVivant
        .from('pros').select('id,partenaire_id').in('partenaire_id', ids)
      const proIds = ((prosData ?? []) as { id: string; partenaire_id: string }[])
      if (proIds.length) {
        const { data: evData } = await supabaseVivant
          .from('events').select('id,pro_id,module').in('pro_id', proIds.map(p => p.id)).eq('status', 'live')
        const evByPro = new Map(((evData ?? []) as { id: string; pro_id: string; module: string }[]).map(e => [e.pro_id, e]))
        const proByPartenaire = new Map(proIds.map(p => [p.partenaire_id, p.id]))
        partenaires = partenaires.map(p => {
          const proId = proByPartenaire.get(p.id)
          const ev2 = proId ? evByPro.get(proId) : undefined
          return ev2 ? { ...p, jeu_event_id: ev2.id, jeu_module: ev2.module } : p
        })
      }
    }
  }

  /* Banques de questions.
     `quizBanques` = les QCM ; `bonusBanques` = les questions bonus (format
     sondage). Les deux vivent dans la MEME table `banques`, distinguees par le
     `type` de leurs questions (voir l en-tete de lib/banques.ts) — on les
     charge donc ensemble, et c est le parcours qui trie par type au moment de
     s en servir. Ajout du 03/09, purement additif : un event sans
     `bonusBanques` charge exactement ce qu il chargeait avant. */
  const banqueIds = ((cfg.quizBanques ?? []) as string[])
    .concat((cfg.bonusBanques ?? []) as string[])
    .filter((id, i, a) => a.indexOf(id) === i)
  let banques: ParcoursBanque[] = []
  if (banqueIds.length) {
    const { data } = await supabaseVivant.from('banques').select('*').in('id', banqueIds)
    /* Questions personnalisees : une {variable} non renseignee n est JAMAIS posee au joueur
       (lib/banquesModeles/resoudre.ts). Sans modele, la liste est inchangee. */
    banques = preparerBanquesJoueur((data ?? []) as ParcoursBanque[])
  }

  return { ev, lots, partenaires, banques }
}

/* ── Écriture joueur en Supabase ── */
export interface JoueurPayload {
  email: string
  prenom?: string
  nom?: string
  tel?: string
  ville?: string
  code_postal?: string
  genre?: string
  age_tranche?: string
  /** AAAA-MM-JJ (13/12/2026) : la tranche d'âge en est calculée en base. */
  date_naissance?: string
  decouverte?: string
  enseigne?: string
  secteur?: string
  client_type?: string
  lot_gagne?: string
  score_moy?: string
  bonus_reponses?: Record<string, unknown>
  quiz_reponses?: unknown
  optin?: boolean
  optin_version?: string
  events: string[]
  ticket_code: string
  source: string
  source_qr?: string | null
  started_at?: string | null
  prefix: string
  /** Tickets NDS : 1 ticket quiz (4/4) + 1 ticket bonus -> jusqu'à 2/station/jour. Défaut quiz=true (autres parcours), bonus=false. */
  quiz_ticket?: boolean
  bonus_ticket?: boolean
}

/* Bloc 2 — mémorise l'identité joueur côté client pour la reconnaissance Super Event */
type JoueurProfile = { id?: string; email?: string; prenom?: string; nom?: string; tel?: string; cp?: string; age?: string; genre?: string }
export function rememberJoueur(id: string | undefined | null, email: string, prenom?: string, extra?: Partial<JoueurProfile>): void {
  if (typeof window === 'undefined') return
  try {
    let prev: Partial<JoueurProfile> = {}
    try { const s = localStorage.getItem('flowin_joueur'); if (s) prev = JSON.parse(s) } catch { /* ignore */ }
    const merged: Partial<JoueurProfile> = {
      ...prev,
      ...(id ? { id } : {}),
      email: (email || prev.email || '').toLowerCase().trim(),
      prenom: (prenom ?? prev.prenom ?? '').trim(),
      ...(extra || {}),
    }
    localStorage.setItem('flowin_joueur', JSON.stringify(merged))
  } catch { /* ignore */ }
}

/* Bloc 2 — attribue les tickets (1 quiz + 1 bonus, max 2/station/jour) + gain immédiat */
export async function attribuerSuperEvent(
  joueurId: string, evId: string, today: string,
  onSite: boolean = true,
  tickets?: { quiz?: boolean; bonus?: boolean }
): Promise<void> {
  const { data: ev } = await supabase
    .from('events')
    .select('super_event_id,gain_immediat,gain_ticket')
    .eq('id', evId)
    .single()
  const row = ev as { super_event_id?: string | null; gain_immediat?: string | null; gain_ticket?: boolean | null } | null
  if (!row || !row.super_event_id) return
  const seId = row.super_event_id

  const quizTk = tickets?.quiz !== false      // défaut true (autres parcours = 1 ticket au scan)
  const bonusTk = tickets?.bonus === true
  /* Sécurité joueurs (19/11) : tickets et gain immédiat décidés en base (joueur existant, partie
     enregistrée, dates du super event, 1 quiz + 1 bonus / station / jour, libellé du gain lu en base).
     Repli sur l'ancien écrit direct seulement si la RPC n'existe pas encore. */
  const rpc = await supabase.rpc('se_attribuer_partie', {
    p_joueur_id: joueurId, p_event_id: evId, p_quiz: onSite && quizTk, p_bonus: onSite && bonusTk, p_sur_place: onSite, p_jour: today,
  })
  if (!rpcAbsente(rpc.error)) return

  if (onSite && row.gain_ticket !== false) {
    const rows: { super_event_id: string; joueur_id: string; event_id: string; jour: string; type: string }[] = []
    if (quizTk) rows.push({ super_event_id: seId, joueur_id: joueurId, event_id: evId, jour: today, type: 'quiz' })
    if (bonusTk) rows.push({ super_event_id: seId, joueur_id: joueurId, event_id: evId, jour: today, type: 'bonus' })
    if (rows.length) {
      await supabase.from('se_tickets').upsert(rows, { onConflict: 'joueur_id,event_id,jour,type', ignoreDuplicates: true })
    }
  }

  if (onSite && row.gain_immediat) {
    const code = 'G-' + Math.random().toString(36).slice(2, 8).toUpperCase()
    await supabase.from('se_gains').insert({
      super_event_id: seId,
      joueur_id: joueurId,
      event_id: evId,
      type: 'immediat',
      libelle: row.gain_immediat,
      code,
      utilise: false,
    })
  }
}

import { captureParrainage } from './parrainage'
import { rpcAbsente } from './rpcRepli'

/* ── Referentiel 8 : gain immediat applique par les jeux ──
   Le choix « gain immediat / tirage » du pro etait enregistre et jamais lu.
   appliquer_regle_gain (sql/appliquer_regle_gain.sql) decide cote base :
   rien sur un super event (tirage uniquement), sinon la regle de l event, ou
   le lot du segment gagnant pour la roue. Le gain part dans `tirages` : meme
   billet, meme validation PIN, meme liste de gagnants que le tirage. */
export interface GainImmediat { lot: string; conditions: string | null; retraitToken: string; ticketCode: string | null }
export async function appliquerRegleGain(joueurId: string, evId: string, lotNom?: string | null): Promise<GainImmediat | null> {
  const { data, error } = await supabase.rpc('appliquer_regle_gain', {
    p_joueur_id: joueurId, p_event_id: evId, p_lot_nom: lotNom ?? null,
  })
  if (error) { console.error('[appliquerRegleGain]', error.message); return null }
  const r = (data ?? {}) as { gagne?: boolean; lot?: string; conditions?: string | null; retrait_token?: string; ticket_code?: string | null }
  if (!r.gagne || !r.lot || !r.retrait_token) return null
  return { lot: r.lot, conditions: r.conditions ?? null, retraitToken: r.retrait_token, ticketCode: r.ticket_code ?? null }
}

/* ── Anti-scan à distance : géolocalisation du scan ── */
function getScanPosition(timeoutMs = 8000): Promise<GeolocationPosition | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => {
    let done = false
    const finish = (v: GeolocationPosition | null) => { if (!done) { done = true; resolve(v) } }
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => finish(pos),
        () => finish(null),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
      )
    } catch { finish(null) }
    setTimeout(() => finish(null), timeoutMs + 500)
  })
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(s)))
}

/**
 * Capture la position au scan et la compare au point de scan (event lat/lng) selon geofence_m.
 * Règles : sur place → ticket ; hors zone → autorisé sans ticket ; refus/indispo → non vérifié, sans ticket.
 * Si l'event n'a pas de coordonnées ou n'est pas dans un Super Event, le géofence ne s'applique pas (ticket normal).
 */
export async function captureScanGeo(evId: string): Promise<{ onSite: boolean; scan: Record<string, unknown> }> {
  const { data: ev } = await supabase
    .from('events')
    .select('lat,lng,super_event_id')
    .eq('id', evId)
    .single()
  const e = ev as { lat?: number | null; lng?: number | null; super_event_id?: string | null } | null
  if (!e || !e.super_event_id || e.lat == null || e.lng == null) {
    return { onSite: true, scan: {} }
  }
  const { data: se } = await supabase.from('super_events').select('geofence_m,geo_controle').eq('id', e.super_event_id).single()
  const seRow = se as { geofence_m?: number | null; geo_controle?: boolean | null } | null

  // Contrôle GPS désactivé : on ne demande pas la position au joueur, MAIS on enregistre
  // toujours le LIEU de la station (lat/lng fixes de l'event) — indispensable au rapport
  // (répartition géographique des participations par station).
  if (!seRow || seRow.geo_controle !== true) {
    return { onSite: true, scan: { scan_lat: e.lat, scan_lng: e.lng, scan_statut: 'station' } }
  }

  let geofence = 150
  if (typeof seRow.geofence_m === 'number' && seRow.geofence_m > 0) geofence = seRow.geofence_m

  const pos = await getScanPosition()
  if (!pos) {
    // Pas de position fournie : on garde le lieu de la station, statut non vérifié.
    return { onSite: false, scan: { scan_lat: e.lat, scan_lng: e.lng, scan_statut: 'non_verifie' } }
  }
  const lat = pos.coords.latitude
  const lng = pos.coords.longitude
  const dist = distanceMeters(lat, lng, e.lat, e.lng)
  const onSite = dist <= geofence
  return {
    onSite,
    scan: { scan_lat: lat, scan_lng: lng, scan_distance_m: dist, scan_statut: onSite ? 'sur_place' : 'hors_zone' },
  }
}

/* ── QR tracés = stations de jeu (lot QR, 31/10) ─────────────────────────────
   Chaque QR porte un `?source=<slug>` (table qr_stations.source_qr). Il est
   traité comme une station de jeu :
     - QR PHYSIQUE (slug ordinaire) : 1 participation par jour, par joueur et
       par QR ;
     - QR DIGITAL (slug `reseaux-*`, convention NDS 2026) : utilisable une
       seule fois par compte — un compte qui a déjà joué l'animation est
       renvoyé en magasin.
   La source est relue dans l'URL pour TOUS les jeux : participations.source_qr
   est écrit par writeJoueur/claimJoueur même quand le jeu ne le passe pas
   (seul NDS2026Client le passait). `parrainage` / `direct` ne sont pas des QR. */
const SOURCES_NON_QR = ['parrainage', 'direct']
export function sourceQrUrl(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const p = new URLSearchParams(window.location.search)
    /* Normalise (audit QR 01/11) : minuscules et jeu de caracteres des slugs. Sans cela, `source=RESEAUX-x`
       n'etait plus lu comme digital (regle « 1 fois par compte » contournee par un simple changement de casse),
       et une chaine arbitraire (espaces, balises, 500 caracteres) etait ecrite telle quelle dans participations.source_qr. */
    const s = (p.get('source') || p.get('utm_source') || '').trim().toLowerCase()
    if (!s || SOURCES_NON_QR.indexOf(s) >= 0) return null
    if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/.test(s)) return null
    return s
  } catch { return null }
}
export function estSourceDigitale(s: string | null | undefined): boolean {
  return !!s && s.indexOf('reseaux-') === 0
}
/** Jour LOCAL (pas UTC) au format AAAA-MM-JJ : la règle « 1 fois par jour »
 *  bascule à minuit chez le joueur, comme le jeu NDS 2026 (ndsYmd). */
export function jourLocal(d: Date = new Date()): string {
  const m = d.getMonth() + 1, j = d.getDate()
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (j < 10 ? '0' : '') + j
}
/** Clé localStorage « déjà joué » DATÉE : par animation, par QR et par jour
 *  local. Le lendemain, la clé change et le joueur peut rejouer. Remplace
 *  l'ancienne `flowin_played_${evId}` sans date, qui bloquait à vie. */
export function cleDejaJoue(evId: string): string {
  return 'flowin_played_' + evId + '_' + (sourceQrUrl() || 'direct') + '_' + jourLocal()
}
/** Trace locale « ce compte a déjà joué cette animation » (toutes sources) :
 *  sert au refus immédiat d'un lien digital déjà utilisé, avant tout appel
 *  serveur. L'ancienne clé sans date compte aussi (joueurs d'avant le lot). */
export function marquerAnimationJouee(evId: string): void {
  try { localStorage.setItem('flowin_evjoue_' + evId, '1') } catch { /* ignore */ }
  /* + trace DATEE (par QR et par jour local) : c'est elle qui decide « Reviens demain ».
     Verification 01/11 : /jouer relisait la trace sans date, donc « Reviens demain »
     restait affiche TOUS LES JOURS suivants et pour tous les QR du meme commerce. */
  try { localStorage.setItem(cleDejaJoue(evId), '1') } catch { /* ignore */ }
}
/** Deja joue AUJOURD'HUI sur CE QR (physique : 1 fois par jour et par QR). Repart a zero chaque nuit. */
export function dejaJoueAujourdhuiCeQr(evId: string): boolean {
  try { return localStorage.getItem(cleDejaJoue(evId)) != null } catch { return false }
}
export function animationDejaJouee(evId: string): boolean {
  try { return localStorage.getItem('flowin_evjoue_' + evId) != null || localStorage.getItem('flowin_played_' + evId) != null } catch { return false }
}

/* Un apercu (?preview=1, cadre telephone des parcours de creation) n ecrit
   jamais de joueur ni de participation. */
function estApercu(): boolean {
  if (typeof window === 'undefined') return false
  try { return new URLSearchParams(window.location.search).has('preview') } catch { return false }
}

export interface ResultatPartie { success: boolean; duplicate: boolean; ticket: string; error?: string; gain?: GainImmediat | null; /** Identifiant du joueur (preuve de la partie pour l'e-mail). */ joueurId?: string; /** Lien digital (`reseaux-*`) déjà utilisé par ce compte sur cette animation. */ digitalRefuse?: boolean }

/** Contrôle serveur des règles de QR (avant l'insert ; les index uniques de
 *  sql/2026-11-01-tirage-auto-liste-gagnants.sql le doublent en base) :
 *    - digital : refus si le compte a DEJA une participation sur l'animation ;
 *    - physique : refus si une participation existe aujourd'hui sur CE QR.
 *  NDS 2026 (prefixe ND) garde sa regle historique : 1/jour/station quel que
 *  soit le QR. */
async function controleRegleQr(joueurId: string, evId: string, sourceQr: string | null, prefix: string): Promise<{ bloque: boolean; digital: boolean; ticket?: string }> {
  /* Sécurité joueurs partie C (19/11) : contrôle en base (RPC), repli direct si la RPC est absente. */
  const debut0 = new Date(); debut0.setHours(0, 0, 0, 0)
  const rq = await supabase.rpc('joueur_regle_qr', { p_joueur_id: joueurId, p_event_id: evId, p_source_qr: sourceQr, p_digital: estSourceDigitale(sourceQr), p_nds: prefix === 'ND', p_depuis: debut0.toISOString() })
  if (!rpcAbsente(rq.error)) {
    const d = (rq.data ?? {}) as { bloque?: boolean; digital?: boolean; ticket?: string | null }
    return { bloque: !!d.bloque, digital: !!d.digital, ticket: d.ticket ?? undefined }
  }
  if (estSourceDigitale(sourceQr)) {
    const { data } = await supabase.from('participations').select('ticket_code').eq('joueur_id', joueurId).eq('event_id', evId).limit(1)
    if (data?.length) return { bloque: true, digital: true, ticket: (data[0] as { ticket_code?: string }).ticket_code }
    return { bloque: false, digital: true }
  }
  const debutJour = new Date(); debutJour.setHours(0, 0, 0, 0)
  let q = supabase.from('participations').select('ticket_code').eq('joueur_id', joueurId).eq('event_id', evId).gte('created_at', debutJour.toISOString())
  /* Hors NDS : quota par QR (les parties digitales, autre source_qr, ne
     comptent donc pas dans le quota physique du jour). */
  if (prefix !== 'ND') q = sourceQr ? q.eq('source_qr', sourceQr) : q.is('source_qr', null)
  const { data } = await q.limit(5)
  const lignes = (data ?? []) as { ticket_code?: string }[]
  if (lignes.length) return { bloque: true, digital: false, ticket: lignes[0].ticket_code }
  return { bloque: false, digital: false }
}

export async function writeJoueur(payload: JoueurPayload): Promise<ResultatPartie> {
  if (estApercu()) return { success: true, duplicate: false, ticket: payload.ticket_code }
  const emailLower = payload.email.toLowerCase().trim()
  const evId = payload.events[0]
  const sourceQr = payload.source_qr !== undefined ? payload.source_qr : sourceQrUrl()

  /* Anti-doublon — CORRIGE (19/07).
     AVANT : .eq('email_lower', …).contains('events', [evId]) — sans aucune borne de date.
     Or `events` est reecrit a chaque partie avec la seule station courante (events: [evId]).
     Consequence : un joueur revenant sur LA MEME station un autre jour etait considere
     comme doublon et REJETE (success:false, aucune participation ecrite), alors que la
     regle metier est « 1 ticket par station ET PAR JOUR ». Il n'y echappait que s'il avait
     joue une autre station entre-temps. Mesure NDS 2026 : 828 des 891 couples
     joueur/station n'existaient que sur un seul jour.
     APRES : on resout l'identite par email, puis on ne bloque que si une participation
     existe deja pour CE joueur, CETTE station, AUJOURD'HUI. */
  /* Sécurité joueurs partie C (19/11) : reconnaissance par RPC (id + prénom seulement). */
  const reco = await reconnaitreParEmail(emailLower, evId)
  const dejaConnu = reco.absente ? (await supabase
    .from('joueurs')
    .select('id,ticket_code,prenom,nom,tel,code_postal,age_tranche,genre')
    .eq('email_lower', emailLower)
    .limit(1)).data : (reco.j ? [{ id: reco.j.id, prenom: reco.j.prenom }] : [])

  if (dejaConnu?.length) {
    const d0 = dejaConnu[0] as {
      id: string; ticket_code?: string; prenom?: string; nom?: string;
      tel?: string; code_postal?: string; age_tranche?: string; genre?: string
    }
    /* Lot QR (31/10) : la regle depend du QR flashe (digital = 1 fois par
       compte, physique = 1/jour/QR) -- controleRegleQr. */
    const ctl = await controleRegleQr(d0.id, evId, sourceQr ?? null, payload.prefix)
    if (ctl.bloque) {
      rememberJoueur(d0.id, emailLower, d0.prenom, {
        nom: d0.nom, tel: d0.tel, cp: d0.code_postal, age: d0.age_tranche, genre: d0.genre,
      })
      marquerAnimationJouee(evId)
      return { success: false, duplicate: true, ticket: ctl.ticket || d0.ticket_code || '', digitalRefuse: ctl.digital }
    }
  }

  const tc = payload.ticket_code || generateTicket(payload.prefix as TicketPrefix)
  const today = new Date().toISOString().slice(0, 10)
  const extId = `j-${payload.prefix.toLowerCase()}-${emailLower.replace(/[^a-z0-9]/g, '-').substring(0, 36)}`

  /* score_moy = colonne NUMERIC. Le payload arrive en "bon/total" (ex "3/4").
     On convertit en pourcentage entier (0-100). Sans conversion, l'upsert échoue
     (invalid input syntax for type numeric) et RIEN n'est enregistré en base. */
  let scoreNum = 0
  let scorePct: number | null = null
  if (payload.score_moy) {
    const parts = String(payload.score_moy).split('/')
    const bon = parseInt(parts[0]) || 0
    const tot = parseInt(parts[1]) || 0
    scoreNum = bon
    scorePct = tot > 0 ? Math.round((bon / tot) * 100) : bon
  }

  /* FAILLE CORRIGEE (19/07) : l'upsert se faisait sur `external_id`, qui contient le
     PREFIXE de l'evenement (j-nd-…, j-pq-…). Or `email_lower` est une colonne GENEREE
     ALWAYS = lower(email) portant un index UNIQUE GLOBAL. Consequence : un joueur deja
     connu sous `j-pq-<email>` qui rejoue sur un autre evenement produisait
     `j-nd-<email>` -> external_id different -> l'upsert tentait un INSERT -> violation
     de joueurs_email_lower_unique -> erreur 23505 -> success:false, AUCUNE participation
     ecrite, joueur rejete en silence. Mesure au NDS 2026 : 0 des 191 anciens joueurs
     (186 Paques + 5 Spin) n'a pu s'inscrire.
     Correctif : on resout l'identite par l'email (verite unique globale), puis UPDATE
     cible si la personne existe deja, INSERT sinon. Le prefixe ne conditionne plus rien. */
  const joueurFields = {
    external_id: extId,
    email: emailLower,
    prenom: payload.prenom?.trim() || null,
    nom: payload.nom?.trim() || null,
    tel: payload.tel?.trim() || null,
    ville: payload.ville?.trim() || null,
    code_postal: payload.code_postal?.trim() || null,
    genre: payload.genre || null,
    age_tranche: payload.age_tranche || null,
    date_naissance: /^\d{4}-\d{2}-\d{2}$/.test(payload.date_naissance || '') ? payload.date_naissance : null,
    decouverte: payload.decouverte || null,
    enseigne: payload.enseigne || null,
    secteur: payload.secteur || null,
    client_type: payload.client_type || 'btoc',
    lot_gagne: payload.lot_gagne || null,
    score_moy: scorePct,
    /* Consentement (lot QR, 31/10) : l'opt-in vaut la 2e case du formulaire,
       NON cochee par defaut -- plus de `true` implicite. */
    optin: payload.optin === true,
    optin_date: today,
    optin_version: payload.optin_version || null,
    last_seen: today,
    events: payload.events,
    ticket_code: tc,
    source: payload.source,
  }

  let joueurRows: { id: string }[] | null = null
  let joueurErr: { message: string } | null = null

  /* Sécurité joueurs partie C (19/11) : inscription par RPC (liste blanche, joueur connu = events /
     last_seen / ticket seulement, comme joueur_marquer_partie). Repli direct si la RPC est absente. */
  const ins = await supabase.rpc('joueur_inscrire', { p_joueur: { ...joueurFields, first_seen: today } })
  const viaRpc = !rpcAbsente(ins.error)
  const existant: { id: string }[] | null = viaRpc ? null : ((await supabase
    .from('joueurs')
    .select('id')
    .eq('email_lower', emailLower)
    .limit(1)).data as { id: string }[] | null)

  if (viaRpc) {
    const d = (ins.data ?? {}) as { ok?: boolean; id?: string; raison?: string }
    if (ins.error) joueurErr = ins.error
    else if (d.ok) joueurRows = [{ id: d.id || '' }] /* id vide : seulement en mode démo (réponse simulée) */
    else joueurErr = { message: 'joueur_inscrire: ' + (d.raison || 'refus') }
  } else if (existant?.length) {
    // Joueur deja connu (quel que soit l'evenement d'origine) -> mise a jour ciblee.
    const dejaId = (existant[0] as { id: string }).id
    const r = await supabase.from('joueurs').update(joueurFields).eq('id', dejaId).select('id')
    /* Le joueur anonyme n a pas le droit UPDATE sur joueurs (durcissement RLS
       d aout) : l update renvoie 0 ligne SANS erreur. Sans ce repli, aucune
       participation n etait ecrite et le joueur recevait un ticket fictif. */
    const maj = r.data as { id: string }[] | null
    joueurRows = maj?.length ? maj : [{ id: dejaId }]
    /* « permission denied » (42501) : selon la base, l'update anonyme est refuse par une ERREUR
       (pas de droit de table) au lieu de renvoyer 0 ligne. Meme traitement : repli sur
       joueur_marquer_partie. Sans cela, tout joueur DEJA CONNU qui rejouait recevait
       « Enregistrement impossible » (constate au rejeu local du 01/11). */
    const refusDroit = !!r.error && ((r.error as { code?: string }).code === '42501' || /permission denied|row-level security/i.test(r.error.message || ''))
    joueurErr = refusDroit ? null : r.error
    /* Sans droit UPDATE, l'event, la date de passage et le ticket du joueur
       passent par une fonction restreinte a ces seuls champs. */
    if (!maj?.length && (!r.error || refusDroit)) {
      await supabase.rpc('joueur_marquer_partie', { p_id: dejaId, p_events: payload.events ?? [], p_ticket: tc })
    }
  } else {
    const r = await supabase
      .from('joueurs')
      .insert({ ...joueurFields, first_seen: today })
      .select('id')
    joueurRows = r.data as { id: string }[] | null
    joueurErr = r.error
  }

  /* Repli : colonne `optin_version` absente en base (sql/07-joueurs-optin-version.sql non applique).
     Sans ce repli, TOUTE inscription echouait (PGRST204). On reessaie sans la version du
     consentement : l'inscription aboutit, seule la trace de version manque. */
  if (!viaRpc && joueurErr && /optin_version/i.test(joueurErr.message || '')) {
    const { optin_version: _v, ...sansVersion } = joueurFields
    void _v
    const r2 = existant?.length
      ? await supabase.from('joueurs').update(sansVersion).eq('id', (existant[0] as { id: string }).id).select('id')
      : await supabase.from('joueurs').insert({ ...sansVersion, first_seen: today }).select('id')
    if (existant?.length) joueurRows = (r2.data as { id: string }[] | null)?.length ? (r2.data as { id: string }[]) : [{ id: (existant[0] as { id: string }).id }]
    else joueurRows = r2.data as { id: string }[] | null
    joueurErr = r2.error
  }

  if (joueurErr) {
    console.error('[writeJoueur] upsert joueur échoué:', joueurErr.message)
    return { success: false, duplicate: false, ticket: tc, error: joueurErr.message }
  }

  /* Participation */
  if (joueurRows?.length) {
    const joueurId = (joueurRows[0] as { id: string }).id
    const geo = await captureScanGeo(evId)
    const quizTk = geo.onSite && payload.quiz_ticket !== false
    const bonusTk = geo.onSite && payload.bonus_ticket === true
    const nbTickets = (quizTk ? 1 : 0) + (bonusTk ? 1 : 0)
    const { error: partErr } = await supabase.from('participations').insert({
      joueur_id: joueurId,
      event_id: evId,
      ticket_code: tc,
      score: scoreNum,
      completed: true,
      tickets: nbTickets,
      bonus_answers: payload.bonus_reponses ?? null,
      source_qr: sourceQr ?? null,
      started_at: payload.started_at ?? null,
      ...geo.scan,
    })
    if (partErr) {
      if ((partErr as { code?: string }).code === '23505') { marquerAnimationJouee(evId); return { success: false, duplicate: true, ticket: tc, digitalRefuse: estSourceDigitale(sourceQr) } }
      console.error('[writeJoueur] insert participation échoué:', partErr.message)
    }
    /* Stockage complet des réponses (profil + découverte + quiz + bonus) dans se_reponses */
    await writeSeReponses({
      joueurId, evId, jour: today,
      source: payload.source,
      decouverte: payload.decouverte,
      form: {
        prenom: payload.prenom ?? null, nom: payload.nom ?? null, email: emailLower,
        tel: payload.tel ?? null, code_postal: payload.code_postal ?? null,
        age_tranche: payload.age_tranche ?? null, genre: payload.genre ?? null,
        optin: payload.optin === true,
      },
      quiz_reponses: payload.quiz_reponses,
      bonus_reponses: payload.bonus_reponses,
      scoreMoy: payload.score_moy,
    })
    /* Bloc 2 — Super Event : tickets (quiz si 4/4, bonus si fait) + gain immédiat, scan sur place */
    await attribuerSuperEvent(joueurId, evId, today, geo.onSite, { quiz: quizTk, bonus: bonusTk })
    const gain = partErr ? null : await appliquerRegleGain(joueurId, evId, payload.lot_gagne)
    rememberJoueur(joueurId, emailLower, payload.prenom, { nom: payload.nom, tel: payload.tel, cp: payload.code_postal, age: payload.age_tranche, genre: payload.genre })
    /* Parrainage : si l'inscription vient d'un lien ?ref=, on l'enregistre (validé + attribué au commerce) */
    await captureParrainage(extId)
    if (!partErr) marquerAnimationJouee(evId)
    return { success: true, duplicate: false, ticket: tc, gain, joueurId }
  }

  return { success: true, duplicate: false, ticket: tc }
}

/* ── Stockage exhaustif des réponses (profil + découverte + quiz + bonus) ── */
async function writeSeReponses(opts: {
  joueurId: string; evId: string; jour: string;
  source?: string; decouverte?: string;
  form?: Record<string, unknown>;
  quiz_reponses?: unknown; bonus_reponses?: unknown;
  scoreMoy?: string;
}): Promise<void> {
  try {
    let scoreNum: number | null = null
    if (opts.scoreMoy) { const p = String(opts.scoreMoy).split('/'); scoreNum = parseInt(p[0]) || 0 }
    let seId: string | null = null
    try {
      const { data: ev } = await supabase.from('events').select('super_event_id').eq('id', opts.evId).single()
      seId = (ev as { super_event_id?: string | null } | null)?.super_event_id ?? null
    } catch { /* ignore */ }
    const payload = {
      joueur_id: opts.joueurId,
      event_id: opts.evId,
      super_event_id: seId,
      jour: opts.jour,
      source: opts.source ?? null,
      decouverte: opts.decouverte ?? null,
      form: opts.form ?? null,
      quiz_reponses: opts.quiz_reponses ?? null,
      bonus_reponses: opts.bonus_reponses ?? null,
      score: scoreNum,
    }
    /* Sécurité joueurs (19/11) : écrit par la RPC se_enregistrer_reponses (contenu identique,
       consentement compris) ; repli sur l'insert direct si la RPC n'existe pas encore. */
    const viaRpc = () => supabase.rpc('se_enregistrer_reponses', {
      p_joueur_id: payload.joueur_id, p_event_id: payload.event_id, p_jour: payload.jour, p_source: payload.source,
      p_decouverte: payload.decouverte, p_form: payload.form, p_quiz_reponses: payload.quiz_reponses,
      p_bonus_reponses: payload.bonus_reponses, p_score: payload.score,
    })
    let r1 = await viaRpc()
    if (r1.error && !rpcAbsente(r1.error)) { await new Promise(r => setTimeout(r, 800)); r1 = await viaRpc() }
    if (!r1.error) return
    if (!rpcAbsente(r1.error)) { console.error('[se_reponses] rpc échouée:', r1.error.message); return }
    // Insert avec 1 ré-essai : évite la perte silencieuse du détail form+quiz sur micro-coupure réseau
    let { error } = await supabase.from('se_reponses').insert(payload)
    if (error) {
      console.error('[se_reponses] insert échoué (tentative 1):', error.message)
      await new Promise(r => setTimeout(r, 800))
      ;({ error } = await supabase.from('se_reponses').insert(payload))
      if (error) console.error('[se_reponses] insert échoué (tentative 2):', error.message)
    }
  } catch (e) { console.error('[se_reponses] exception:', e) }
}

/* ── Bloc 2 — Compte joueur déjà créé (reconnaissance) ── */
export function getJoueurLocal(): { id: string; email: string; prenom?: string; nom?: string; tel?: string; cp?: string; age?: string; genre?: string } | null {
  if (typeof window === 'undefined') return null
  try {
    const s = localStorage.getItem('flowin_joueur')
    if (s) {
      const o = JSON.parse(s) as { id?: string; email?: string; prenom?: string; nom?: string; tel?: string; cp?: string; age?: string; genre?: string }
      if (o.id && o.email) return { id: o.id, email: o.email, prenom: o.prenom, nom: o.nom, tel: o.tel, cp: o.cp, age: o.age, genre: o.genre }
    }
  } catch { /* ignore */ }
  return null
}

/* ── Historique joueur (anti-répétition) ──
   Récupère, sur TOUTES les participations passées d'un joueur reconnu (tout le festival, pas juste
   la station courante) : les ids de questions de quiz déjà vues (à exclure du prochain tirage) et si
   la question bonus a déjà été répondue au moins une fois (pour la masquer ensuite). Lecture seule,
   best-effort : en cas d'erreur réseau on retourne un historique vide (comportement identique à
   aujourd'hui, sans blocage ni régression pour les joueurs non reconnus). */
export async function fetchJoueurHistory(joueurId: string): Promise<{ answeredQuizIds: string[]; bonusDone: boolean }> {
  try {
    /* Sécurité joueurs (19/11) : la RPC ne renvoie que les ids de questions vues et le drapeau bonus. */
    const h = await supabase.rpc('mon_historique_reponses', { p_joueur_id: joueurId })
    if (!h.error) {
      const o = (h.data || {}) as { answered_quiz_ids?: string[]; bonus_done?: boolean }
      return { answeredQuizIds: Array.isArray(o.answered_quiz_ids) ? o.answered_quiz_ids : [], bonusDone: o.bonus_done === true }
    }
    if (!rpcAbsente(h.error)) return { answeredQuizIds: [], bonusDone: false }
    const { data, error } = await supabase
      .from('se_reponses')
      .select('quiz_reponses,bonus_reponses')
      .eq('joueur_id', joueurId)
      .limit(200)
    if (error || !data) return { answeredQuizIds: [], bonusDone: false }
    const seen = new Set<string>()
    let bonusDone = false
    for (const row of data as { quiz_reponses?: { qid?: string }[] | null; bonus_reponses?: Record<string, unknown> | null }[]) {
      if (Array.isArray(row.quiz_reponses)) {
        for (const a of row.quiz_reponses) { if (a && a.qid) seen.add(a.qid) }
      }
      if (row.bonus_reponses && Object.keys(row.bonus_reponses).length > 0) bonusDone = true
    }
    return { answeredQuizIds: Array.from(seen), bonusDone }
  } catch {
    return { answeredQuizIds: [], bonusDone: false }
  }
}

/** RPC joueur_reconnaitre (partie C) : { absente: true } si la RPC n'existe pas encore en base. */
async function reconnaitreParEmail(emailLower: string, evId: string): Promise<{ absente: boolean; j: { id: string; prenom?: string; dejaJoue: boolean } | null }> {
  const r = await supabase.rpc('joueur_reconnaitre', { p_email: emailLower, p_event_id: evId, p_jour: new Date().toISOString().slice(0, 10) })
  if (rpcAbsente(r.error)) return { absente: true, j: null }
  const d = r.data as { id?: string; prenom?: string | null; deja_joue?: boolean } | null
  return { absente: false, j: d && d.id ? { id: d.id, prenom: d.prenom ?? undefined, dejaJoue: !!d.deja_joue } : null }
}

/* ── Bloc 2 — Reconnaissance par EMAIL (compte, pas appareil) ──
   Lecture seule. À l'accueil/inscription, on retrouve le compte par email_lower
   pour pré-remplir et router vers claimJoueur (garde-fou ticket par compte).
   alreadyPlayed = a déjà une participation pour CET event (dédup downstream). */
export async function lookupJoueurByEmail(
  email: string,
  evId: string
): Promise<{ id: string; email: string; prenom?: string; nom?: string; tel?: string; cp?: string; age?: string; genre?: string; alreadyPlayed: boolean; ticket?: string } | null> {
  const emailLower = (email || '').toLowerCase().trim()
  if (emailLower.indexOf('@') === -1) return null
  /* Sécurité joueurs partie C (19/11) : la RPC ne renvoie que l'id et le prénom (jamais le
     téléphone ni le nom d'un autre) ; le formulaire n'est donc plus pré-rempli au-delà du prénom. */
  const reco = await reconnaitreParEmail(emailLower, evId)
  if (!reco.absente) return reco.j ? { id: reco.j.id, email: emailLower, prenom: reco.j.prenom, alreadyPlayed: reco.j.dejaJoue } : null
  const { data, error } = await supabase
    .from('joueurs')
    .select('id,email,prenom,nom,tel,code_postal,age_tranche,genre,events,ticket_code')
    .eq('email_lower', emailLower)
    .limit(1)
  if (error || !data?.length) return null
  const j = data[0] as { id: string; email?: string; prenom?: string; nom?: string; tel?: string; code_postal?: string; age_tranche?: string; genre?: string; events?: string[]; ticket_code?: string }
  const _today = new Date().toISOString().slice(0, 10)
  const { data: _pjToday } = await supabase
    .from('participations').select('id').eq('joueur_id', j.id).eq('event_id', evId).eq('played_date', _today).limit(1)
  const alreadyPlayed = !!(_pjToday && _pjToday.length)
  return {
    id: j.id, email: j.email || emailLower, prenom: j.prenom, nom: j.nom, tel: j.tel,
    cp: j.code_postal, age: j.age_tranche, genre: j.genre,
    alreadyPlayed, ticket: j.ticket_code,
  }
}

/* ── Bloc 2 — Réclamer (joueur déjà inscrit) : participation + ticket/gain SANS re-formulaire ── */
export async function claimJoueur(
  joueur: { id: string; email: string; prenom?: string },
  evId: string,
  prefix: TicketPrefix,
  bonus?: Record<string, unknown>,
  extra?: { quiz_reponses?: unknown; score?: string; decouverte?: string; source?: string; source_qr?: string; started_at?: string; quizTicket?: boolean; bonusTicket?: boolean; lotGagne?: string }
): Promise<ResultatPartie> {
  if (estApercu()) return { success: true, duplicate: false, ticket: generateTicket(prefix) }
  const emailLower = joueur.email.toLowerCase().trim()
  const today = new Date().toISOString().slice(0, 10)
  const sourceQr = extra?.source_qr !== undefined ? extra.source_qr : sourceQrUrl()
  /* Regle du QR flashe : digital = 1 fois par compte, physique = 1/jour/QR
     (NDS 2026 : 1/jour/station). Rejouable un autre jour sur un QR physique. */
  const ctl = await controleRegleQr(joueur.id, evId, sourceQr ?? null, prefix)
  if (ctl.bloque) {
    rememberJoueur(joueur.id, emailLower, joueur.prenom)
    marquerAnimationJouee(evId)
    return { success: false, duplicate: true, ticket: ctl.ticket ?? '', digitalRefuse: ctl.digital }
  }
  const tc = generateTicket(prefix)
  /* L'UPDATE direct sur joueurs est refuse a l'anonyme (0 ligne, sans erreur) :
     events / last_seen / ticket passent par la fonction restreinte. */
  await supabase.rpc('joueur_marquer_partie', { p_id: joueur.id, p_events: [evId], p_ticket: tc })
  const geo = await captureScanGeo(evId)
  const quizTk = geo.onSite && extra?.quizTicket !== false
  const bonusTk = geo.onSite && extra?.bonusTicket === true
  const nbTickets = (quizTk ? 1 : 0) + (bonusTk ? 1 : 0)
  const sc = extra?.score ? (parseInt(String(extra.score).split('/')[0]) || 0) : 0
  const { error: partErr2 } = await supabase.from('participations').insert({ joueur_id: joueur.id, event_id: evId, ticket_code: tc, score: sc, completed: true, tickets: nbTickets, bonus_answers: bonus ?? null, source_qr: sourceQr ?? null, started_at: extra?.started_at ?? null, ...geo.scan })
  if (partErr2) {
    if ((partErr2 as { code?: string }).code === '23505') { rememberJoueur(joueur.id, emailLower, joueur.prenom); marquerAnimationJouee(evId); return { success: false, duplicate: true, ticket: tc, digitalRefuse: estSourceDigitale(sourceQr) } }
    return { success: false, duplicate: false, ticket: tc, error: partErr2.message }
  }
  await writeSeReponses({
    joueurId: joueur.id, evId, jour: today,
    source: extra?.source ?? 'nds2026',
    decouverte: extra?.decouverte,
    form: { email: emailLower, prenom: joueur.prenom ?? null },
    quiz_reponses: extra?.quiz_reponses,
    bonus_reponses: bonus,
    scoreMoy: extra?.score,
  })
  await attribuerSuperEvent(joueur.id, evId, today, geo.onSite, { quiz: quizTk, bonus: bonusTk })
  const gain = await appliquerRegleGain(joueur.id, evId, extra?.lotGagne)
  rememberJoueur(joueur.id, emailLower, joueur.prenom)
  marquerAnimationJouee(evId)
  return { success: true, duplicate: false, ticket: tc, gain }
}

/* ── File d'attente durable des écritures (option hors-ligne) ──
   Si l'enregistrement d'un jeu échoue (réseau coupé), on stocke le job en local et on le rejoue
   automatiquement au retour du réseau. Sûr : claimJoueur dédup par jour/station, writeJoueur rejoue
   le même ticket_code -> pas de double comptage. On garde le job tant qu'il n'a pas abouti. */
const NDS_WQ_KEY = 'flowin_nds_wq'
type NdsWriteJob =
  | { id: string; kind: 'claim'; joueur: { id: string; email: string; prenom?: string }; evId: string; prefix: TicketPrefix; bonus?: Record<string, unknown>; extra?: { quiz_reponses?: unknown; score?: string; decouverte?: string; source?: string; source_qr?: string; started_at?: string; quizTicket?: boolean; bonusTicket?: boolean } }
  | { id: string; kind: 'write'; payload: JoueurPayload }

type NdsWriteJobInput = NdsWriteJob extends infer T ? (T extends { id: string } ? Omit<T, 'id'> : never) : never
export function ndsQueueWrite(job: NdsWriteJobInput): void {
  try {
    const arr = JSON.parse(localStorage.getItem(NDS_WQ_KEY) || '[]') as NdsWriteJob[]
    arr.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 8), ...job } as NdsWriteJob)
    localStorage.setItem(NDS_WQ_KEY, JSON.stringify(arr.slice(-50)))
  } catch { /* localStorage indispo : on ignore */ }
}

let _ndsFlushing = false
export async function ndsFlushQueue(): Promise<void> {
  if (_ndsFlushing) return
  let arr: NdsWriteJob[] = []
  try { arr = JSON.parse(localStorage.getItem(NDS_WQ_KEY) || '[]') as NdsWriteJob[] } catch { return }
  if (!Array.isArray(arr) || arr.length === 0) return
  _ndsFlushing = true
  const remaining: NdsWriteJob[] = []
  for (const job of arr) {
    try {
      const res = job.kind === 'claim'
        ? await claimJoueur(job.joueur, job.evId, job.prefix, job.bonus, job.extra)
        : await writeJoueur(job.payload)
      if (!(res.success || res.duplicate)) remaining.push(job) // vrai échec réseau : on retente plus tard
    } catch { remaining.push(job) }
  }
  try { localStorage.setItem(NDS_WQ_KEY, JSON.stringify(remaining)) } catch { /* ignore */ }
  _ndsFlushing = false
}

/* ── Fisher-Yates shuffle ── */
export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* ── Shared CSS generator ── */
/* P7 (16/09) : les jeux suivent la charte NDS 2026 (lib/nds2026Design.ts,
   base sombre canonique) : Manrope, fond #2a1036 -> #160820, bouton degrade
   #8E2E9E -> #E0218A, cartes et options comme les ecrans quiz du gabarit,
   filet or / magenta / violet. `couleur` (couleur de l event) reste celle du
   code ticket. */
export const NDS_JEU_FOND = 'linear-gradient(180deg,#2a1036,#160820)'
export const NDS_JEU_POLICE = "'Manrope',system-ui,sans-serif"
export function parcoursCSS(couleur: string): string {
  return `
    @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800;900&display=swap');
    *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
    html,body{height:100%;background:#0c0a12}
    body{font-family:${NDS_JEU_POLICE};-webkit-font-smoothing:antialiased}
    .app{max-width:430px;margin:0 auto;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:${NDS_JEU_FOND};color:#fff;font-family:${NDS_JEU_POLICE}}
    .screen{flex:1;padding:20px;overflow-y:auto;display:flex;flex-direction:column;position:relative}
    .btn,.btn-cta{width:100%;padding:16px;border:none;border-radius:50px;background:linear-gradient(90deg,#8E2E9E,#E0218A);color:#fff;font-size:17px;font-weight:800;cursor:pointer;font-family:inherit;transition:transform .1s;box-shadow:0 10px 24px rgba(224,33,138,.35)}
    .btn:active,.btn-cta:active{transform:scale(.98)} .btn:disabled,.btn-cta:disabled{opacity:.6}
    .btn-ghost{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:50px;color:rgba(255,255,255,.7);font-size:13px;font-weight:700;padding:11px;cursor:pointer;width:100%;font-family:inherit;margin-top:8px}
    .back{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:18px;flex-shrink:0;color:#fff}
    .input{width:100%;padding:13px 14px;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.14);border-radius:13px;color:#fff;font-size:15px;font-weight:600;outline:none;font-family:inherit}
    .input::placeholder{color:rgba(255,255,255,.32)}
    .input:focus{border-color:#E0218A} .input.err{border-color:#f87171}
    .label{display:block;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:rgba(255,255,255,.45);margin-bottom:5px}
    .err,.err-msg{font-size:11px;color:#f87171;margin-top:3px;font-weight:700}
    .header{display:flex;align-items:center;gap:10px;margin-bottom:20px}
    .title{font-weight:800;font-size:19px}
    .sub{font-size:12px;color:rgba(255,255,255,.5)}
    .card{position:relative;overflow:hidden;background:linear-gradient(180deg,#2B1036,#160820);border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:16px;box-shadow:0 14px 30px rgba(43,16,54,.38)}
    .card:before{content:"";position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#F5A100,#E0218A,#6f4bd8)}
    .chip{display:inline-flex;align-items:center;gap:5px;background:rgba(224,33,138,.18);border:1px solid #E0218A;border-radius:100px;padding:4px 12px;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:#ffd5ec}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .opt{background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14);border-radius:14px;padding:14px 15px;cursor:pointer;font-size:15px;font-weight:600;text-align:left;color:#fff;width:100%;font-family:inherit;margin-bottom:10px}
    .opt.sel{border-color:#E0218A;background:rgba(224,33,138,.16)}
    .source-chip{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:7px 13px;font-size:12px;font-weight:600;color:rgba(255,255,255,.62);cursor:pointer;font-family:inherit}
    .source-chip.sel{background:rgba(224,33,138,.18);border-color:#E0218A;color:#ffd5ec}
    .gender-btn{flex:1;padding:11px;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.14);border-radius:13px;font-weight:700;color:#fff;cursor:pointer;font-family:inherit;font-size:14px}
    .gender-btn.sel{background:rgba(224,33,138,.18);border-color:#E0218A;color:#ffd5ec}
    .ticket-code{font-size:28px;font-weight:900;color:${couleur || '#E0218A'};letter-spacing:.1em;margin:12px 0;font-family:ui-monospace,Menlo,monospace;text-align:center}
    .part-tile{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:14px;text-align:center;cursor:pointer}
    .part-tile-avatar{width:52px;height:52px;border-radius:12px;margin:0 auto 6px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:18px;background:rgba(224,33,138,.18);color:#ffd5ec;object-fit:contain}
    .link-btn{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 14px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;margin-bottom:8px}
    /* Fiche partenaire partagée (ParcoursPartenaires.tsx), commune a tous les
       parcours -- avant ca Tombola etait le seul module a avoir une vraie
       fiche partenaire, chaque autre module reinventait la sienne ou n en
       avait aucune. */
    .part-sheet-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:50;display:flex;align-items:flex-end}
    .part-sheet{background:#1E1530;border-radius:20px 20px 0 0;padding:20px;width:100%;max-width:430px;margin:0 auto;max-height:80dvh;overflow-y:auto}
    .part-sheet-avatar{width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.06);border:2px solid rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:28px;margin:0 auto 12px;overflow:hidden}
    .part-sheet-avatar img{width:100%;height:100%;object-fit:contain}
    select.input option{background:#2B1036}
    .progress{display:flex;gap:6px;margin-bottom:16px}
    .progress-step{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.12)}
    .progress-step.on{background:linear-gradient(90deg,#8E2E9E,#E0218A)}
    .rgpd{display:flex;gap:10px;align-items:flex-start;margin:12px 0 0;font-size:11px;color:rgba(255,255,255,.5);line-height:1.5}
    .rgpd-check{width:20px;height:20px;border-radius:6px;background:linear-gradient(90deg,#8E2E9E,#E0218A);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:12px}
    /* Habillage de marque des ecrans d'accueil (P8, 18/09) : halo lumineux
       derriere le logo/emoji de l'operation + badge Flowin en pied d'ecran --
       avant ca, l'accueil de Vote/QuizSolo/QuizMaster etait un simple emoji
       flottant sur fond nu, sans aucune identite Flowin visible
       (Romain : « pas du tout dans la charte graphique, pas engageant »). */
    .parc-logo-halo{width:96px;height:96px;border-radius:50%;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;font-size:44px;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.18),rgba(255,255,255,.03) 62%);border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 40px rgba(224,33,138,.3),0 0 60px rgba(142,46,158,.35);position:relative}
    .parc-logo-halo:before{content:"";position:absolute;inset:-13px;border-radius:50%;background:conic-gradient(from 180deg,#F5A100,#E0218A,#6f4bd8,#F5A100);opacity:.4;filter:blur(15px);z-index:-1}
    .parc-logo-halo svg,.parc-logo-halo img{max-width:56px;max-height:56px}
    .parc-flowin-badge{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:18px;opacity:.6}
    .parc-flowin-badge img{height:13px;width:auto}
    .parc-flowin-badge span{font-size:9.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:rgba(255,255,255,.6)}
  `
}

/* ── Texte RGPD unique, partagé par tous les formulaires de parcours ──
   Avant ce commit, chaque module (Vote/Quiz/QuizSolo/Tombola) portait son
   propre libellé RGPD, legerement different d un module a l autre -- texte
   exact impose par Romain, a utiliser partout (cf CLAUDE.md). */
/* Consentement (lot QR, 31/10) — deux vraies cases, NON cochees par defaut,
   dans tous les jeux sauf NDS 2026 (inchange). La 1re conditionne la
   participation, la 2e alimente joueurs.optin. */
export const CONSENTEMENT_JEU = "J'autorise Flowin à conserver mes coordonnées uniquement dans le cadre du jeu. Mes données ne sont ni échangées ni revendues."
/* Audit 17/11 : même texte que les masters (/jouer), même donnée collectée (joueurs.optin). */
export const CONSENTEMENT_ANIMATIONS = 'Je souhaite rester en contact avec Flowin Event : offres, bons deals, prochains events.'
export const CONSENTEMENT_MENTION = 'Tes données sont utilisées par Flowin ou par le commerce choisi. Elles ne sont jamais vendues, échangées ni commercialisées.'
export const CONSENTEMENT_VERSION = 'flowin-consentement-2026-11-17'
export const RGPD_TEXT = "J'accepte que mes coordonnées soient utilisées pour ce jeu. Traitées et utilisées par Flowin, mes données ne sont ni vendues ni échangées, en respect avec la loi RGPD."

/* ── Shared Form Component helper ── */
export const SOURCES = ['Instagram', 'Facebook', 'Affiche / Flyer', 'Bouche à oreille', 'Autre']
export const SECTEURS = ['Commerce & Négoce', 'Point de vente indépendant', 'Restaurateur', 'Association / Événementiel', 'Municipalité / Office de tourisme', 'Centre commercial', 'Entreprise / RH', 'Organisateur de salon']
export const AGE_OPTIONS = [
  { val: '', label: "Tranche d'âge" },
  { val: '-18', label: 'Moins de 18 ans' },
  { val: '18-25', label: '18–25 ans' },
  { val: '26-35', label: '26–35 ans' },
  { val: '36-50', label: '36–50 ans' },
  { val: '51-65', label: '51–65 ans' },
  { val: '65+', label: '66 ans et plus' },
]

/* ── Sondage Brigade Verte : enregistrement anonyme (stats RSE, zéro PII) ──
   Écrit les réponses du sondage dès la fin du bloc bonus, que la personne
   s'inscrive ensuite ou non. Aucune donnée personnelle. Gated côté UI par
   cfg.sondageAnonyme. Échec silencieux : ne bloque jamais le parcours. */
export async function writeSondageBrigade(evId: string, reponses: Record<string, unknown>): Promise<void> {
  try {
    await supabase.from('sondage_brigade').insert({ event_id: evId, reponses: reponses ?? {} })
  } catch (e) {
    console.error('[sondage_brigade] insert anonyme échoué:', e)
  }
}
