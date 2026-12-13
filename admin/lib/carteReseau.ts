/**
 * Carte du réseau (SA, /dashboard/carte-reseau) et carte publique des commerces
 * (/carte-commerces). Données : RPC carte_reseau_sa (super admin seulement) et
 * carte_commerces_publique (sans login : nom, adresse, GPS, logo, type de jeu).
 * SQL : sql/2026-11-10-sa-carte-relance.sql.
 *
 * Couleurs de catégorie (DECISIONS) : Animation = bleu, Super Event = orange.
 * Le violet ne sert ici QUE de couleur de donnée : « les deux ».
 */
import { supabase } from '@/lib/supabase'
import { ACCENT_ANIM, ACCENT_SUPER } from '@/lib/charte'
import type { OffreFlashCarte } from '@/lib/offresFlash'

export type TypeCommerce = 'animation' | 'super_event' | 'les_deux'
export type FiltreCarte = 'animation' | 'super_event' | 'les_deux'

export interface CommerceCarte {
  cle: string
  nom: string | null
  adresse: string | null
  lat: number
  lng: number
  logo: string | null
  type: TypeCommerce
  jeux: string[]
  nb_animations?: number
  nb_super_events?: number
  actif?: boolean
  pro_id?: string | null
  /** v2 publique (17/11) : lien du jeu en cours, lot à gagner, horaires, animation en cours. */
  lien_jeu?: string | null
  lot?: string | null
  horaires?: string | null
  en_cours?: boolean | null
  /** v3 (13/12) : date de début d'une station pas encore en cours (« Début le … »). */
  debut?: string | null
  /** Offre flash en ligne du commerce (09/12/2026, RPC offres_flash_carte), la plus proche de sa fin. */
  flash?: OffreFlashCarte | null
  /** Fiche à ouvrir au toucher d'un point (public) : /commerce/<cle> ou /super-event/<id>. */
  href?: string
  /** Partenaire Flowin (par défaut) ou autre commerce (données déjà en base seulement). */
  reseau?: 'partenaire' | 'autre'
  /** Super event : période lisible et nombre de stations. */
  periode?: string
  nb_stations?: number
}

/** 13/12 : compte a ne jamais montrer sur la carte publique (technique, gabarit, recette TEST, pro-test-*). Meme regle pour les commerces et les offres flash. */
export function estCompteCache(nom: string | null | undefined, proId?: string | null): boolean {
  const n = String(nom || '')
  if (/\(technique\)|^\s*gabarit/i.test(n)) return true
  if (proId && /^pro-test-|^gabarit|technique/i.test(String(proId))) return true
  if (process.env.NEXT_PUBLIC_CARTE_AFFICHER_TEST === '1') return false
  return /^\s*test\b/i.test(n)
}

/** Ajoute les offres flash aux commerces (même clé md5(pro_id)) ; un commerce absent de la carte est ajouté. */
export function avecOffresFlash(l: CommerceCarte[], offres: OffreFlashCarte[]): CommerceCarte[] {
  const parCle: Record<string, OffreFlashCarte> = {}
  offres.filter(o => !estCompteCache(o.commerce, (o as { pro_id?: string | null }).pro_id)).forEach(o => { if (!parCle[o.cle] || o.fin < parCle[o.cle].fin) parCle[o.cle] = o })
  const vus: Record<string, boolean> = {}
  const r = l.map(c => { vus[c.cle] = true; return parCle[c.cle] ? { ...c, flash: parCle[c.cle] } : c })
  Object.keys(parCle).forEach(k => {
    if (vus[k]) return
    const o = parCle[k]
    r.push({ cle: k, nom: o.commerce, adresse: o.adresse, lat: o.lat, lng: o.lng, logo: null, type: 'animation', jeux: [], flash: o, href: `/commerce/${k}`, reseau: 'partenaire' })
  })
  return r
}

export const COULEUR_TYPE: Record<TypeCommerce, string> = {
  animation: ACCENT_ANIM,
  super_event: ACCENT_SUPER,
  les_deux: '#1B3A5C',
}

export const LIBELLE_TYPE: Record<TypeCommerce, string> = {
  animation: 'Animation',
  super_event: 'Super Event',
  les_deux: 'Les deux',
}

/** Animation : commerces qui ont une animation (seule ou avec un super event) ; idem Super Event ; Les deux : tous. */
export function filtrer(l: CommerceCarte[], f: FiltreCarte): CommerceCarte[] {
  if (f === 'les_deux') return l
  return l.filter(c => c.type === f || c.type === 'les_deux')
}

/** Normalise la réponse RPC (audit 17/11 : erreur console `g.map` sur la carte SA quand la
 *  réponse n'est pas une liste, ou quand `jeux` / GPS sont nuls). */
function propre(data: unknown): CommerceCarte[] {
  if (!Array.isArray(data)) return []
  return (data as CommerceCarte[])
    .filter(c => c && typeof c.lat === 'number' && typeof c.lng === 'number' && isFinite(c.lat) && isFinite(c.lng))
    /* 11/12 : jamais un compte technique (gabarit « Master » du super event) sur une carte. */
    .filter(c => !/\(technique\)|^gabarit/i.test(String(c.nom || '')) && !estCompteCache(c.nom, c.pro_id))
    /* 13/12 : jamais un compte de recette (nom commençant par TEST) sur la carte publique ; même règle que le Super Admin (estTest). */
    /* Recette locale seulement : NEXT_PUBLIC_CARTE_AFFICHER_TEST=1 (jamais defini en production) montre les comptes TEST. */
    .map(c => ({ ...c, href: c.pro_id ? undefined : `/commerce/${c.cle}`, reseau: 'partenaire' as const, jeux: Array.isArray(c.jeux) ? c.jeux : [], type: (c.type === 'animation' || c.type === 'super_event' || c.type === 'les_deux') ? c.type : 'animation' }))
}

export async function fetchCarteReseauSA(): Promise<CommerceCarte[]> {
  const { data, error } = await supabase.rpc('carte_reseau_sa')
  if (error) { console.error('[carte_reseau_sa]', error.message); return [] }
  return propre(data)
}

export async function fetchCarteCommercesPublique(): Promise<CommerceCarte[]> {
  const v3 = await supabase.rpc('carte_commerces_publique_v3')
  if (!v3.error) return propre(v3.data)
  const v2 = await supabase.rpc('carte_commerces_publique_v2')
  if (!v2.error) return propre(v2.data)
  const { data, error } = await supabase.rpc('carte_commerces_publique')
  if (error) { console.error('[carte_commerces_publique]', error.message); return [] }
  return propre(data)
}


/** Super events en cours et à venir, un point par super event : moyenne des positions de ses stations (events.lat/lng).
 *  Aucune donnée inventée : un super event sans station géolocalisée n'est pas sur la carte. */
export async function fetchSuperEventsCarte(): Promise<CommerceCarte[]> {
  const { chargerSuperEventsPublics, periodeLongue } = await import('@/lib/superEventsPublic')
  const liste = await chargerSuperEventsPublics().catch(() => [])
  if (!liste.length) return []
  const ev = await supabase.from('events').select('super_event_id,lat,lng').in('super_event_id', liste.map(s => s.id)).not('lat', 'is', null).not('lng', 'is', null)
  const par: Record<string, { lat: number; lng: number }[]> = {}
  ;((ev.data ?? []) as { super_event_id: string; lat: number; lng: number }[]).forEach(e => { (par[e.super_event_id] = par[e.super_event_id] || []).push({ lat: e.lat, lng: e.lng }) })
  const r: CommerceCarte[] = []
  liste.forEach(s => {
    const pts = par[s.id]
    if (!pts || !pts.length) return
    const lat = pts.reduce((a, b) => a + b.lat, 0) / pts.length, lng = pts.reduce((a, b) => a + b.lng, 0) / pts.length
    r.push({ cle: s.id, nom: s.nom, adresse: s.ville, lat, lng, logo: null, type: 'super_event', jeux: [], en_cours: s.etat === 'en_cours',
      href: `/super-event/${encodeURIComponent(s.id)}`, periode: periodeLongue(s.date_d, s.date_f), nb_stations: s.nb })
  })
  return r
}
