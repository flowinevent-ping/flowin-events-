import { supabase } from '@/lib/supabase'
import type { QrStation } from '@/lib/dashboard'
import { lienAncien, lienPermanent } from '@/lib/qrPermalien'
import { libelleSource } from '@/lib/nds'

/**
 * QR TRACES = STATIONS DE JEU (lot QR, 31/10).
 *
 * Decision client : le pro cree autant de QR qu'il veut, chacun nomme, rattache
 * a un SUPPORT et type PHYSIQUE ou DIGITAL, publie tout de suite (plus de
 * validation Flowin). Chaque QR est une « station de jeu » au sens de NDS 2026 :
 * son `source_qr` est porte par le lien (`?source=`), ecrit dans
 * visites.source (flash) et participations.source_qr (partie), et les regles
 * de jeu en dependent (lib/parcours.ts, controleRegleQr) :
 *   - physique : 1 participation par jour, par joueur et par QR ;
 *   - digital  : 1 seule fois par compte -- son slug commence par `reseaux-`
 *     (convention NDS 2026, deja lue par evenement_tracking et ParcoursHero).
 *
 * Table : qr_stations (nom, source_qr, publie) + colonnes `support` et
 * `type_qr` ajoutees par sql/2026-11-01-tirage-auto-liste-gagnants.sql. Tant
 * que ce SQL n'est pas applique, l'insertion retombe sur les seules colonnes
 * historiques : le type reste lisible par le prefixe du slug.
 */

export type TypeQr = 'physique' | 'digital'

/** Types de support a pictogramme (Romain, 10/11/2026 soir : « QR = métrique de chaque support »).
 *  `p` = cle du pictogramme (components/operations/PictoSupport). Les reseaux sociaux sont digitaux. */
export const SUPPORTS_QR: { v: string; digital: boolean; p: string }[] = [
  { v: 'Bus / transport', digital: false, p: 'bus' },
  { v: 'Instagram', digital: true, p: 'instagram' },
  { v: 'Facebook', digital: true, p: 'facebook' },
  { v: 'TikTok', digital: true, p: 'tiktok' },
  { v: 'Affiche', digital: false, p: 'affiche' },
  { v: 'Flyer', digital: false, p: 'flyer' },
  { v: 'Ticket de caisse', digital: false, p: 'ticket' },
  { v: 'Vitrine / comptoir', digital: false, p: 'vitrine' },
  { v: 'Site web', digital: false, p: 'site' },
  { v: 'Presse / magazine', digital: false, p: 'presse' },
  { v: 'Radio', digital: false, p: 'radio' },
  { v: 'Autre', digital: false, p: 'autre' },
]
/** Anciens libelles encore en base -> pictogramme. */
const PICTO_ANCIENS: Record<string, string> = {
  'Entrée / vitrine': 'vitrine', 'Caisse': 'ticket', 'Snapchat': 'autre', 'Support publicitaire': 'affiche',
}
/** Cle de pictogramme d un support (texte libre tolere). */
export function pictoDuSupport(support: string | null | undefined, source?: string | null): string {
  const s = support || ''
  const t = SUPPORTS_QR.find(x => x.v === s)
  if (t) return t.p
  if (PICTO_ANCIENS[s]) return PICTO_ANCIENS[s]
  const k = (s + ' ' + (source || '')).toLowerCase()
  if (k.indexOf('bus') >= 0 || k.indexOf('tram') >= 0) return 'bus'
  if (k.indexOf('insta') >= 0) return 'instagram'
  if (k.indexOf('facebook') >= 0) return 'facebook'
  if (k.indexOf('tiktok') >= 0) return 'tiktok'
  if (k.indexOf('magasin') >= 0 || k.indexOf('vitrine') >= 0) return 'vitrine'
  if (k.indexOf('caisse') >= 0) return 'ticket'
  if (k.indexOf('affiche') >= 0 || k.indexOf('tracking') >= 0) return 'affiche'
  if (k.indexOf('flyer') >= 0) return 'flyer'
  return 'autre'
}
/** Piste de prix (non tranchee) : 2 QR de tracking inclus, au-dela « QR supplementaire ». Informatif. */
export const QR_INCLUS = 2
export const typeParDefaut = (support: string): TypeQr =>
  (SUPPORTS_QR.find(s => s.v === support)?.digital ? 'digital' : 'physique')

export interface QrTrace {
  /** null pour un QR par defaut (non enregistre en base, lien toujours valide). */
  id: string | null
  nom: string
  support: string | null
  type: TypeQr
  source_qr: string
  publie: boolean
  parDefaut?: boolean
  /** Code court du QR permanent (sql/09-qr-permaliens.sql) ; null = pas encore de code (SQL non applique). */
  code_court?: string | null
  /** Archive (sql/2026-11-10-sa-carte-relance.sql) : le QR reste valable au scan, il sort des listes. */
  archive_le?: string | null
}

/** Lien a imprimer / copier / encoder pour un QR : le permalien /q/<code> quand le QR a un code
 *  (le jeu n'est alors PAS dans l'URL), sinon l'ancien lien (le jeu est dans l'URL : ce QR casserait
 *  si on changait de jeu -- `estPermanent` permet de l'afficher). */
export const urlDuQr = (q: QrTrace, eventId: string, module: string | null | undefined): string =>
  q.code_court ? lienPermanent(q.code_court) : lienAncien(eventId, module, q.source_qr)
export const estPermanent = (q: QrTrace): boolean => !!q.code_court

/** Les 2 QR donnes a la creation (13/12/2026) : un QR digital et un QR « autre support » avec lien de suivi.
 *  Ils sont enregistres a la creation de l'animation (creerQrsParDefaut), jamais a la simple consultation.
 *  Un event ancien SANS aucun QR en base les voit ici (non enregistres, lien toujours valide). */
export const QR_PAR_DEFAUT: QrTrace[] = [
  { id: null, nom: 'Réseaux sociaux', support: 'Instagram', type: 'digital', source_qr: 'reseaux-instagram', publie: true, parDefaut: true },
  { id: null, nom: 'Autre support', support: 'Autre', type: 'physique', source_qr: 'tracking', publie: true, parDefaut: true },
]
/** Slugs deja utilises par d'anciens defauts : jamais reattribues a un QR cree par le pro (statistiques des QR imprimes). */
const SLUGS_RESERVES = ['magasin', 'reseaux-instagram', 'tracking']
/** Noms des anciens QR par defaut, pour les statistiques. */
const NOMS_ANCIENS: QrTrace[] = [{ id: null, nom: 'En magasin', support: 'Vitrine / comptoir', type: 'physique', source_qr: 'magasin', publie: true, parDefaut: true }]

export const estDigital = (source: string | null | undefined) => !!source && source.indexOf('reseaux-') === 0

function slugBrut(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40)
}

/** Slug du QR : `reseaux-<support>-<nom>` pour un digital, `<nom>` sinon ;
 *  suffixe -2, -3… s il existe deja sur l event (ou parmi les QR par defaut). */
export function slugQr(nom: string, support: string, type: TypeQr, existants: string[]): string {
  let base = slugBrut(nom) || slugBrut(support) || 'qr'
  if (type === 'digital') {
    const sup = slugBrut(support)
    base = 'reseaux-' + (sup && base.indexOf(sup) !== 0 ? sup + '-' : '') + base
  } else if (base.indexOf('reseaux-') === 0) {
    base = base.slice(8) || 'qr' /* un physique ne doit jamais etre lu comme digital */
  }
  const pris = existants.concat(SLUGS_RESERVES)
  let s = base, n = 2
  while (pris.indexOf(s) >= 0) { s = base + '-' + n; n++ }
  return s
}

type LigneQr = QrStation & { support?: string | null; type_qr?: string | null; code_court?: string | null; archive_le?: string | null }

export function versQrTrace(r: LigneQr): QrTrace {
  const type: TypeQr = r.type_qr === 'digital' || r.type_qr === 'physique' ? r.type_qr : (estDigital(r.source_qr) ? 'digital' : 'physique')
  return { id: r.id, nom: r.nom, support: r.support ?? null, type, source_qr: r.source_qr, publie: r.publie !== false, code_court: r.code_court ?? null, archive_le: r.archive_le ?? null }
}

export async function fetchQrTraces(eventId: string): Promise<QrTrace[]> {
  const { data, error } = await supabase.from('qr_stations').select('*').eq('event_id', eventId).order('created_at')
  if (error) { console.error('[fetchQrTraces]', error.message); return [] }
  return ((data ?? []) as LigneQr[]).map(versQrTrace)
}

export type ResultatChangementJeu = { ok: boolean; erreur?: string }

/** Change le jeu derriere TOUS les QR de l'animation (module + master ensemble) : le QR imprime ne
 *  change pas. Reserve au proprietaire et au Super Admin, journalise (sql/08). */
export async function changerJeuStation(eventId: string, jeu: string): Promise<ResultatChangementJeu> {
  const { error } = await supabase.rpc('changer_jeu_station', { p_event_id: eventId, p_module: jeu })
  if (!error) return { ok: true }
  const m = error.message || ''
  if (/Could not find the function|changer_jeu_station|schema cache/i.test(m) && !/propriétaire/.test(m)) return { ok: false, erreur: 'Fonction non disponible : le SQL 09-qr-permaliens.sql n’est pas encore appliqué.' }
  return { ok: false, erreur: m }
}

/** QR enregistres ; sans aucun QR en base (event ancien), les 2 QR par defaut non enregistres. */
export function avecDefauts(qrs: QrTrace[]): QrTrace[] {
  /* 13/12 : les defauts ne sont montres que pour un event ancien sans AUCUN QR en base (archives comprises). */
  return qrs.length ? qrs : QR_PAR_DEFAUT.slice()
}

/** Cree un QR publie immediatement. Retourne le QR cree, ou une erreur. */
export async function creerQrTrace(eventId: string, p: { nom: string; support: string; type: TypeQr; source?: string }, existants: string[]): Promise<{ qr: QrTrace | null; erreur?: string }> {
  const nom = p.nom.trim() || p.support
  const source_qr = p.source && existants.indexOf(p.source) < 0 ? p.source : slugQr(nom, p.support, p.type, existants)
  const base = { event_id: eventId, nom, source_qr, publie: true }
  let r = await supabase.from('qr_stations').insert({ ...base, support: p.support, type_qr: p.type }).select('*').single()
  /* Colonnes support/type_qr pas encore creees (SQL non applique) : on
     retombe sur les colonnes historiques, le type reste porte par le slug. */
  if (r.error && /support|type_qr|column/i.test(r.error.message)) {
    r = await supabase.from('qr_stations').insert(base).select('*').single()
  }
  if (r.error || !r.data) return { qr: null, erreur: r.error?.message ?? 'QR non enregistré' }
  const qr = versQrTrace(r.data as LigneQr)
  return { qr: { ...qr, support: qr.support ?? p.support, type: p.type } }
}

/** Cree les 2 QR par defaut d'une nouvelle animation (un digital, un « autre support » avec lien de suivi). Jamais de doublon :
 *  les slugs sont fixes et la base refuse un second (event_id, source_qr). Retourne les QR enregistres. */
export async function creerQrsParDefaut(eventId: string): Promise<{ qrs: QrTrace[]; erreurs: number }> {
  const qrs: QrTrace[] = []
  let erreurs = 0
  for (const d of QR_PAR_DEFAUT) {
    const r = await creerQrTrace(eventId, { nom: d.nom, support: d.support || d.nom, type: d.type, source: d.source_qr }, qrs.map(x => x.source_qr))
    if (r.qr) qrs.push(r.qr); else erreurs++
  }
  return { qrs, erreurs }
}

/** Support propose pour un intitule saisi : celui dont le mot figure dans le nom, sinon « Autre ». */
export function supportPourNom(nom: string): string {
  const p = pictoDuSupport('', nom)
  return SUPPORTS_QR.find(s => s.p === p)?.v ?? 'Autre'
}

export async function renommerQrTrace(id: string, nom: string): Promise<boolean> {
  const n = nom.trim()
  if (!n) return false
  const { error } = await supabase.from('qr_stations').update({ nom: n }).eq('id', id)
  return !error
}

export async function archiverQrTrace(id: string, archive: boolean): Promise<boolean> {
  const { error } = await supabase.from('qr_stations').update({ archive_le: archive ? new Date().toISOString() : null }).eq('id', id)
  return !error
}

export async function publierQrTrace(id: string, publie: boolean): Promise<boolean> {
  const { error } = await supabase.from('qr_stations').update({ publie }).eq('id', id)
  return !error
}

/** Remplacer un QR (lot 6 B, 24/11/2026) : le pro seul, sans confirmation de Flowin. Le QR actuel est désactivé
 *  (publie=false : /q/<code> affiche « QR désactivé »), un nouveau QR du même support est créé. Les flashs d'avant
 *  restent comptés (visites.source inchangé). `desactive_le` / `remplace_par` : sql/2026-11-24-lots-cessible-qr-remplacer.sql
 *  (tant que non appliqué, seule la colonne `publie` est écrite). Un QR sans id (par défaut non enregistré) ne se remplace pas. */
export async function remplacerQrTrace(eventId: string, q: QrTrace, existants: string[]): Promise<{ qr: QrTrace | null; desactiveA?: string; erreur?: string }> {
  if (!q.id) return { qr: null, erreur: 'Ce QR n’est pas encore enregistré.' }
  const maintenant = new Date().toISOString()
  /* Le nouveau QR d'abord : si la création échoue, l'ancien reste actif (jamais un support sans QR). */
  const n = await creerQrTrace(eventId, { nom: q.nom, support: q.support || q.nom, type: q.type }, existants)
  if (!n.qr) return { qr: null, erreur: n.erreur ?? 'Le nouveau QR n’a pas pu être créé.' }
  let r = await supabase.from('qr_stations').update({ publie: false, desactive_le: maintenant, remplace_par: n.qr.source_qr }).eq('id', q.id)
  if (r.error && /desactive_le|remplace_par|column/i.test(r.error.message)) r = await supabase.from('qr_stations').update({ publie: false }).eq('id', q.id)
  if (r.error) return { qr: n.qr, erreur: 'Le nouveau QR est créé, mais l’ancien n’a pas pu être désactivé (droits).' }
  return { qr: n.qr, desactiveA: maintenant }
}

/** Flashs du jour pour un QR (visites sans étape portant cette source, depuis minuit heure locale). */
export async function fetchFlashsAujourdhui(eventId: string, source: string): Promise<number> {
  const debut = new Date(); debut.setHours(0, 0, 0, 0)
  const { count, error } = await supabase.from('visites').select('id', { count: 'exact', head: true }).eq('event_id', eventId).eq('source', source).is('etape', null).gte('created_at', debut.toISOString())
  return error ? 0 : (count ?? 0)
}

/* ── Statistiques par QR ─────────────────────────────────────────────────────
   Meme mecanique que les stations NDS : flash = ligne visites sans etape
   portant la source ; partie = ligne participations portant source_qr ;
   joueurs = joueurs distincts. Les lignes sans source sont « Lien principal ». */
export interface StatQr { source: string; nom: string; type: TypeQr; flashs: number; parties: number; joueurs: number; support?: string | null }

export async function fetchStatsQr(eventIds: string[]): Promise<StatQr[]> {
  if (!eventIds.length) return []
  /* 1. RPC stats_qr_evenement (sql/2026-11-01-…) : comptes exacts cote base,
     sans plafond de lignes. 2. Repli client si le SQL n'est pas applique. */
  const rpc = await supabase.rpc('stats_qr_evenement', { p_events: eventIds })
  if (!rpc.error && Array.isArray(rpc.data)) {
    const { data: qrsRows } = await supabase.from('qr_stations').select('*').in('event_id', eventIds)
    const noms = new Map<string, QrTrace>()
    NOMS_ANCIENS.concat(QR_PAR_DEFAUT).forEach(q => noms.set(q.source_qr, q))
    ;((qrsRows ?? []) as LigneQr[]).forEach(r => noms.set(r.source_qr, versQrTrace(r)))
    const rows = (rpc.data as { source: string | null; flashs: number; parties: number; joueurs: number }[]).slice()
    /* Les QR enregistres apparaissent meme a zero (le pro voit qu'ils existent). */
    ;((qrsRows ?? []) as LigneQr[]).forEach(r => {
      if (!r.archive_le && !rows.some(x => (x.source || '') === r.source_qr)) rows.push({ source: r.source_qr, flashs: 0, parties: 0, joueurs: 0 })
    })
    return rows.map(r => {
      const k = r.source || ''
      const q = noms.get(k)
      return {
        source: k,
        nom: k === '' ? 'Lien principal (sans QR tracé)' : q ? q.nom : libelleSource(k),
        type: q ? q.type : estDigital(k) ? 'digital' as const : 'physique' as const,
        support: q ? q.support : null,
        flashs: Number(r.flashs) || 0, parties: Number(r.parties) || 0, joueurs: Number(r.joueurs) || 0,
      }
    }).sort((x, y) => y.flashs + y.parties - (x.flashs + x.parties))
  }
  const [qrRes, visRes, partRes] = await Promise.all([
    supabase.from('qr_stations').select('*').in('event_id', eventIds),
    supabase.from('visites').select('source').in('event_id', eventIds).is('etape', null).limit(20000),
    supabase.from('participations').select('source_qr,joueur_id').in('event_id', eventIds).limit(20000),
  ])
  const noms = new Map<string, QrTrace>()
  NOMS_ANCIENS.concat(QR_PAR_DEFAUT).forEach(q => noms.set(q.source_qr, q))
  ;((qrRes.data ?? []) as LigneQr[]).forEach(r => noms.set(r.source_qr, versQrTrace(r)))
  const m = new Map<string, { flashs: number; parties: number; joueurs: Set<string> }>()
  const cle = (s: string | null | undefined) => {
    const k = (s || '').trim()
    return !k || k === 'direct' ? '' : k
  }
  const ligne = (k: string) => {
    let x = m.get(k)
    if (!x) { x = { flashs: 0, parties: 0, joueurs: new Set<string>() }; m.set(k, x) }
    return x
  }
  ;((visRes.data ?? []) as { source: string | null }[]).forEach(v => { ligne(cle(v.source)).flashs++ })
  ;((partRes.data ?? []) as { source_qr: string | null; joueur_id: string | null }[]).forEach(p => {
    const x = ligne(cle(p.source_qr)); x.parties++
    if (p.joueur_id) x.joueurs.add(p.joueur_id)
  })
  /* Les QR enregistres apparaissent meme a zero : le pro voit qu'ils existent. */
  ;((qrRes.data ?? []) as LigneQr[]).forEach(r => { ligne(r.source_qr) })
  const out: StatQr[] = []
  m.forEach((v, k) => {
    const q = noms.get(k)
    out.push({
      source: k,
      nom: k === '' ? 'Lien principal (sans QR tracé)' : q ? q.nom : libelleSource(k),
      type: q ? q.type : estDigital(k) ? 'digital' : 'physique',
      support: q ? q.support : null,
      flashs: v.flashs, parties: v.parties, joueurs: v.joueurs.size,
    })
  })
  return out.sort((a, b) => b.flashs + b.parties - (a.flashs + a.parties))
}

/** « D'où viennent vos joueurs » (10/12) : joueurs par canal. QR papier = QR physiques et lien principal sans QR
 *  tracé (le QR imprimé de la station) ; lien digital = QR digitaux (`reseaux-*`) ; parrainage à part. */
export function partsProvenance(lignes: StatQr[]): { valeur: string; n: number }[] {
  let papier = 0, digital = 0, parrainage = 0
  lignes.forEach(l => {
    if (l.source === 'parrainage') parrainage += l.joueurs
    else if (l.type === 'digital') digital += l.joueurs
    else papier += l.joueurs
  })
  return [{ valeur: 'QR papier', n: papier }, { valeur: 'Lien digital', n: digital }, { valeur: 'Parrainage', n: parrainage }].filter(p => p.n > 0)
}
