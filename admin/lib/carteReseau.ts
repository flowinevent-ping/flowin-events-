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
}

/** Ajoute les offres flash aux commerces (même clé md5(pro_id)) ; un commerce absent de la carte est ajouté. */
export function avecOffresFlash(l: CommerceCarte[], offres: OffreFlashCarte[]): CommerceCarte[] {
  const parCle: Record<string, OffreFlashCarte> = {}
  offres.forEach(o => { if (!parCle[o.cle] || o.fin < parCle[o.cle].fin) parCle[o.cle] = o })
  const vus: Record<string, boolean> = {}
  const r = l.map(c => { vus[c.cle] = true; return parCle[c.cle] ? { ...c, flash: parCle[c.cle] } : c })
  Object.keys(parCle).forEach(k => {
    if (vus[k]) return
    const o = parCle[k]
    r.push({ cle: k, nom: o.commerce, adresse: o.adresse, lat: o.lat, lng: o.lng, logo: null, type: 'animation', jeux: [], flash: o })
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
    .filter(c => !/\(technique\)|^gabarit/i.test(String(c.nom || '')))
    /* 13/12 : jamais un compte de recette (nom commençant par TEST) sur la carte publique ; même règle que le Super Admin (estTest). */
    /* Recette locale seulement : NEXT_PUBLIC_CARTE_AFFICHER_TEST=1 (jamais defini en production) montre les comptes TEST. */
    .filter(c => process.env.NEXT_PUBLIC_CARTE_AFFICHER_TEST === '1' || !/^\s*test\b/i.test(String(c.nom || '')))
    .map(c => ({ ...c, jeux: Array.isArray(c.jeux) ? c.jeux : [], type: (c.type === 'animation' || c.type === 'super_event' || c.type === 'les_deux') ? c.type : 'animation' }))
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
