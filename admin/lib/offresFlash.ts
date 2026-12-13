/**
 * OFFRES FLASH (maquettes validées par Romain le 09/12/2026).
 * Table et droits : sql/2026-12-09-offres-flash.sql (offres_flash, arreter_offre_flash, offres_flash_carte).
 * Le pro lance (toujours « À valider »), le Super Admin met en ligne et choisit les canaux,
 * le joueur la voit sur la carte. Fin automatique à l'heure : tout se calcule sur l'heure actuelle.
 * Table absente (SQL pas encore appliqué) : les écrans affichent « Bientôt disponible », jamais d'erreur brute.
 */
import { supabase } from '@/lib/supabase'

export type TypeFlash = 'invendus' | 'derniere_piece' | 'premiers'
export type StatutFlash = 'a_valider' | 'en_ligne'
export type Canal = 'diffusion_carte' | 'diffusion_appli' | 'diffusion_parcours'

export interface OffreFlash {
  id: string
  pro_id: string
  type: TypeFlash
  texte: string
  debut: string
  fin: string
  limite: number | null
  diffusion_carte: boolean
  diffusion_appli: boolean
  diffusion_parcours: boolean
  statut: StatutFlash
  created_at: string
  commerce?: string
  /** v2 (13/12/2026) */
  produit?: string | null
  categorie?: string | null
  quantite?: number | null
  quantite_restante?: number | null
  prix?: string | null
  prevenir_favoris?: boolean
}

/** Offre visible sur la carte publique (RPC offres_flash_carte). `cle` = md5(pro_id), comme la carte des commerces. */
export interface OffreFlashCarte {
  id: string
  cle: string
  commerce: string
  adresse: string | null
  lat: number
  lng: number
  type: TypeFlash
  texte: string
  debut: string
  fin: string
  limite: number | null
  produit?: string | null
  categorie?: string | null
  quantite?: number | null
  quantite_restante?: number | null
  prix?: string | null
}

/** Catégories proposées au pro (puces). */
export const CATEGORIES_FLASH: { id: string; label: string }[] = [
  { id: 'boulangerie', label: 'Boulangerie' },
  { id: 'vetements', label: 'Vêtements' },
  { id: 'bar-cafe', label: 'Bar, café' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'autre', label: 'Autre' },
]
export const LIBELLE_CATEGORIE: Record<string, string> = Object.fromEntries(CATEGORIES_FLASH.map(c => [c.id, c.label]))

/** Durées proposées (minutes). 24 h au plus. */
export const DUREES_FLASH: { min: number; label: string }[] = [
  { min: 30, label: '30 min' },
  { min: 90, label: '1 h 30' },
  { min: 180, label: '3 h' },
]

/** Compte à rebours « 01:12:08 » (ou « 08:41 » sous l'heure). */
export function chrono(fin: string, maintenant = Date.now()): string {
  const s = Math.max(0, Math.floor((new Date(fin).getTime() - maintenant) / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  const d = (n: number) => String(n).padStart(2, '0')
  return h ? `${d(h)}:${d(m)}:${d(x)}` : `${d(m)}:${d(x)}`
}

/** Libellé court d'une offre : « Croissants -50 % ». */
export function libelleOffre(o: { produit?: string | null; prix?: string | null; texte: string }): string {
  if (o.produit) return o.prix ? `${o.produit} ${o.prix}` : o.produit
  return o.texte
}

export const TYPES_FLASH: { id: TypeFlash; label: string }[] = [
  { id: 'invendus', label: 'Invendus' },
  { id: 'derniere_piece', label: 'Dernière pièce' },
  { id: 'premiers', label: 'Les premiers' },
]
export const LIBELLE_TYPE_FLASH: Record<TypeFlash, string> = { invendus: 'Invendus', derniere_piece: 'Dernière pièce', premiers: 'Les premiers' }
export const CANAUX: { id: Canal; label: string }[] = [
  { id: 'diffusion_carte', label: 'Carte' },
  { id: 'diffusion_appli', label: 'Appli' },
  { id: 'diffusion_parcours', label: 'Parcours' },
]

/** Couleur des offres flash (maquette) : orange vif, jamais de violet. */
export const ORANGE_FLASH = '#EA580C'

const TABLE_ABSENTE = /offres_flash|does not exist|schema cache|PGRST20[25]|42P01|42883/i
export const absente = (m: string | undefined) => !!m && TABLE_ABSENTE.test(m)

/** « 18 h », « 19 h 30 ». */
export function heure(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const h = d.getHours(), m = d.getMinutes()
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/** « 18 h – 19 h 30 » ; ajoute la date si l'offre n'est pas d'aujourd'hui. */
export function horaire(debut: string, fin: string, maintenant = new Date()): string {
  const d = new Date(debut)
  const jour = d.toDateString() === maintenant.toDateString() ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' · '
  return `${jour}${heure(d)} – ${heure(fin)}`
}

/** « Encore 1 h 12 », « Encore 8 min », « Dans 20 min », « Terminée ». */
export function tempsRestant(debut: string, fin: string, maintenant = Date.now()): string {
  const a = new Date(debut).getTime(), b = new Date(fin).getTime()
  const f = (ms: number) => {
    const min = Math.max(1, Math.round(ms / 60000))
    const h = Math.floor(min / 60), m = min % 60
    return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`
  }
  if (maintenant >= b) return 'Terminée'
  if (maintenant < a) return `Dans ${f(a - maintenant)}`
  return `Encore ${f(b - maintenant)}`
}

/** « Les 15 premiers » pour la limite facultative. */
export const libelleLimite = (n: number | null | undefined) => (n ? `Les ${n} premiers` : '')

/** Heures « HH:MM » du jour → dates ; une fin plus tôt que le début passe au lendemain. */
export function plage(de: string, a: string, base = new Date()): { debut: Date; fin: Date } | null {
  const m1 = /^(\d{1,2}):(\d{2})$/.exec(de), m2 = /^(\d{1,2}):(\d{2})$/.exec(a)
  if (!m1 || !m2) return null
  const debut = new Date(base); debut.setHours(+m1[1], +m1[2], 0, 0)
  const fin = new Date(base); fin.setHours(+m2[1], +m2[2], 0, 0)
  if (fin <= debut) fin.setDate(fin.getDate() + 1)
  return { debut, fin }
}

export const enCours = (o: { fin: string }, maintenant = Date.now()) => new Date(o.fin).getTime() > maintenant

/* ── Pro ─────────────────────────────────────────────────────────────────── */

export async function listerMesOffres(proId: string): Promise<{ liste: OffreFlash[]; indisponible: boolean }> {
  const { data, error } = await supabase.from('offres_flash').select('*').eq('pro_id', proId).order('fin', { ascending: false }).limit(20)
  if (error) return { liste: [], indisponible: absente(error.message) }
  return { liste: (data ?? []) as OffreFlash[], indisponible: false }
}

export async function lancerOffre(o: { pro_id: string; type: TypeFlash; produit: string; categorie: string; quantite: number | null; prix: string; debut: Date; fin: Date; prevenir: boolean }): Promise<{ ok: boolean; erreur?: string }> {
  const produit = o.produit.trim(), prix = o.prix.trim()
  const { error } = await supabase.from('offres_flash').insert({
    pro_id: o.pro_id, type: o.type, texte: (prix ? `${produit} ${prix}` : produit).slice(0, 120), produit, categorie: o.categorie || null,
    quantite: o.quantite, prix: prix || null, prevenir_favoris: o.prevenir, debut: o.debut.toISOString(), fin: o.fin.toISOString(),
  })
  if (!error) return { ok: true }
  if (absente(error.message)) return { ok: false, erreur: 'Bientôt disponible : activation en cours.' }
  if (/limite/i.test(error.message)) return { ok: false, erreur: '3 offres flash en cours au plus.' }
  if (/row-level security|42501/i.test(error.message)) return { ok: false, erreur: 'Connecte-toi à ton espace pour lancer une offre.' }
  return { ok: false, erreur: 'Offre non enregistrée. Réessaie.' }
}

export async function prolongerOffre(id: string, minutes: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('prolonger_offre_flash', { p_id: id, p_minutes: minutes })
  return !error && !!data
}

export async function ajusterRestante(id: string, restante: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('ajuster_offre_flash', { p_id: id, p_restante: restante })
  return !error && data === true
}

export async function arreterOffre(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('arreter_offre_flash', { p_id: id })
  return !error && data === true
}

/* ── Super Admin ─────────────────────────────────────────────────────────── */

export async function listerToutesOffres(): Promise<{ liste: OffreFlash[]; indisponible: boolean; erreur?: string }> {
  const { data, error } = await supabase.from('offres_flash').select('*, pros(nom, nom_commercial)').order('fin', { ascending: false }).limit(300)
  if (error) return { liste: [], indisponible: absente(error.message), erreur: error.message }
  const liste = (data ?? []).map((d: Record<string, unknown>) => {
    const p = d.pros as { nom?: string | null; nom_commercial?: string | null } | null
    const { pros: _p, ...reste } = d // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...(reste as unknown as OffreFlash), commerce: (p?.nom_commercial || p?.nom || '[commerce à compléter]') }
  })
  return { liste, indisponible: false }
}

export async function modifierOffre(id: string, champs: Partial<Pick<OffreFlash, Canal | 'statut'>>): Promise<boolean> {
  const { error } = await supabase.from('offres_flash').update(champs).eq('id', id)
  return !error
}

/* ── Carte publique ──────────────────────────────────────────────────────── */

export async function fetchOffresFlashCarte(): Promise<OffreFlashCarte[]> {
  let r = await supabase.rpc('offres_flash_carte_v2')
  if (r.error) r = await supabase.rpc('offres_flash_carte')
  const { data, error } = r
  if (error || !Array.isArray(data)) return []
  return (data as OffreFlashCarte[]).filter(o => typeof o.lat === 'number' && typeof o.lng === 'number' && isFinite(o.lat) && isFinite(o.lng))
}


/* ── Fiche commerce (RPC commerce_public) ────────────────────────────────── */

export interface OffreFiche { id: string; type: TypeFlash; texte: string; produit: string | null; categorie: string | null; prix: string | null; quantite: number | null; restante: number | null; limite: number | null; debut: string; fin: string }
export interface FicheCommercePublic {
  cle: string; nom: string; categorie: string | null; adresse: string | null; lat: number | null; lng: number | null
  logo: string | null; horaires: string | null; lien_jeu: string | null; lot: string | null; offres: OffreFiche[]; maintenant: string
}
export async function chargerCommerce(cle: string): Promise<FicheCommercePublic | null> {
  const { data, error } = await supabase.rpc('commerce_public', { p_cle: cle })
  if (error || !data) return null
  return data as FicheCommercePublic
}
