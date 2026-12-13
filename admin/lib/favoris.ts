/**
 * FAVORIS du participant (13/12/2026) : « rester en contact » avec un commerce.
 * Le joueur est identifié par l'identité locale du jeu (getJoueurLocal) ; les RPC vérifient seulement que le joueur existe
 * (même niveau que mes_lots). Table : joueurs_favoris (sql/2026-12-13-offres-flash-v2.sql).
 * Au premier cœur, on propose les alertes du téléphone (une seule demande de permission, jamais bloquant).
 */
import { supabase } from '@/lib/supabase'
import { getJoueurLocal } from '@/lib/parcours'
import { synchroniserRappels } from '@/lib/pushJoueur'

export interface Favori { cle: string; nom: string; adresse: string | null; logo: string | null; flash_id: string | null; flash_texte: string | null; flash_fin: string | null; flash_restante: number | null }

export function joueurId(): string | null {
  const j = getJoueurLocal()
  return j && j.id && j.id.indexOf('demo') !== 0 ? j.id : null
}

export async function estFavori(cle: string): Promise<boolean> {
  const id = joueurId()
  if (!id) return false
  const { data, error } = await supabase.rpc('favori_est', { p_joueur_id: id, p_cle: cle })
  return !error && data === true
}

/** Ajoute ou retire. Retourne le nouvel état, ou null si pas d'identité / erreur. */
export async function basculerFavori(cle: string, actuel: boolean): Promise<boolean | null> {
  const id = joueurId()
  if (!id) return null
  const { data, error } = await supabase.rpc(actuel ? 'favoris_retirer' : 'favoris_ajouter', { p_joueur_id: id, p_cle: cle })
  if (error || !(data as { ok?: boolean } | null)?.ok) return null
  if (!actuel) void synchroniserRappels(id, true)
  return !actuel
}

export async function listerFavoris(): Promise<Favori[]> {
  const id = joueurId()
  if (!id) return []
  const { data, error } = await supabase.rpc('favoris_lister', { p_joueur_id: id })
  return error || !Array.isArray(data) ? [] : (data as Favori[])
}
