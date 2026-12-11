/**
 * Appel de la fonction d'envoi « ton compte Flowin est prêt » (supabase/functions/envoi-compte-pret, 11/12/2026).
 * La page ne donne que la campagne et des identifiants de joueurs : l'adresse, le prénom et le consentement sont
 * relus en base par la fonction. Tant que la fonction ne répond pas « actif » (secret COMPTE_PRET_ACTIF posé par
 * Romain), rien ne part : elle renvoie seulement l'état. Fonction absente ou base non prête : verrouillé.
 */
import { SUPABASE_URL, SUPABASE_ANON, sessionSAFraiche } from './supabase'

export type ActionEnvoi = 'etat' | 'envoyer' | 'test'
export type EtatEnvoi = {
  campagne: string; nom_evenement: string | null; liaison: string | null
  a_envoyer: number; envoyes: number; erreurs: number; incertains: number; exclus: Record<string, number>
}
export type ReponseEnvoi = {
  ok: boolean; actif: boolean; lot: number; pdf: boolean
  etat?: EtatEnvoi
  /** Compteurs de CET appel (le total est dans etat). */
  envoyes: number; erreurs: number; reste: number
  plafond: boolean; skipped?: boolean; raison?: string
  sansSession?: boolean; absente?: boolean
}

const VIDE: ReponseEnvoi = { ok: false, actif: false, lot: 20, pdf: true, envoyes: 0, erreurs: 0, reste: 0, plafond: false }

/** Tailles de paquet proposées (le plafond Gmail du jour est de 450). */
export const TAILLES_PAQUET = [50, 100, 300] as const

export async function appelerEnvoi(campagne: string, action: ActionEnvoi, joueurs: string[], max?: number): Promise<ReponseEnvoi> {
  const s = await sessionSAFraiche()
  if (!s) return { ...VIDE, sansSession: true, raison: 'Connexion Super Admin requise.' }
  try {
    const r = await fetch(SUPABASE_URL + '/functions/v1/envoi-compte-pret', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ campagne, action, joueurs, max }),
    })
    if (r.status === 404) return { ...VIDE, absente: true, raison: 'Fonction d\'envoi non installée.' }
    const d = await r.json().catch(() => null) as (Partial<ReponseEnvoi> & { error?: string }) | null
    if (!d || typeof d !== 'object') return { ...VIDE, raison: 'Réponse illisible (' + r.status + ').' }
    return {
      ...VIDE, ...d,
      ok: r.ok && d.ok === true, actif: d.actif === true,
      envoyes: Number(d.envoyes) || 0, erreurs: Number(d.erreurs) || 0, reste: Number(d.reste) || 0, plafond: d.plafond === true,
      raison: d.raison || d.error,
    }
  } catch (e) { return { ...VIDE, absente: true, raison: e instanceof Error ? e.message : 'Réseau indisponible.' } }
}
