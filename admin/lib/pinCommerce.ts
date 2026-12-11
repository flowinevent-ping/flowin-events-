/**
 * PIN CAISSE DU COMMERCE (sécurité 10/12/2026, sql/2026-12-10-fermer-pin-et-stats-joueurs.sql).
 *
 * Le PIN n'est plus une colonne lisible de `partenaires` : il vit dans une table fermée et se lit par la
 * fonction `partenaire_pin_lire`, qui exige le pro propriétaire du commerce ou le Super Admin. Donc :
 *  - à appeler depuis le NAVIGATEUR (le rendu serveur n'a pas de session) ;
 *  - tant que le SQL n'est pas appliqué, la fonction n'existe pas : repli sur l'ancienne colonne ;
 *  - sans session ou sans droit : `etat: 'refuse'`, à afficher (jamais un « — » qui ferait croire à « pas de PIN »).
 * La VÉRIFICATION du PIN en caisse ne passe pas par ici : verifier_pin_pro / valider_lot, côté base.
 */
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { rpcAbsente } from './rpcRepli'

export interface LecturePin {
  pin: string | null
  /** 'ok' : lu (pin null = aucun PIN défini) ; 'refuse' : pas de session ou pas le droit ; 'erreur' : lecture impossible. */
  etat: 'ok' | 'refuse' | 'erreur'
}

export const MESSAGE_PIN_CONNEXION = 'Connectez-vous pour voir le code PIN.'
export const MESSAGE_PIN_ERREUR = 'Code PIN non chargé : rechargez la page.'

function texte(v: unknown): string | null {
  const x = typeof v === 'string' ? v.trim() : ''
  return x ? x : null
}

export async function lirePinCommerce(partenaireId: string | null | undefined): Promise<LecturePin> {
  if (!partenaireId) return { pin: null, etat: 'ok' }
  if (typeof window === 'undefined') return { pin: null, etat: 'refuse' }
  const r = await supabase.rpc('partenaire_pin_lire', { p_partenaire: partenaireId })
  if (rpcAbsente(r.error)) {
    /* Avant l'application du SQL : ancienne colonne (encore lisible). */
    const { data, error } = await supabase.from('partenaires').select('code_pin').eq('id', partenaireId).maybeSingle()
    if (error) return { pin: null, etat: 'erreur' }
    return { pin: texte((data as { code_pin?: unknown } | null)?.code_pin), etat: 'ok' }
  }
  if (r.error) {
    const brut = `${r.error.code ?? ''} ${r.error.message ?? ''}`
    if (/42501|permission denied|acces refuse|jwt|401|403/i.test(brut)) return { pin: null, etat: 'refuse' }
    return { pin: null, etat: 'erreur' }
  }
  /* Mode démo : une RPC court-circuitée rend un objet, pas un texte. */
  if (r.data !== null && typeof r.data !== 'string') return { pin: null, etat: 'ok' }
  return { pin: texte(r.data), etat: 'ok' }
}

/** Change le PIN (Super Admin seulement). Renvoie null si enregistré, sinon le message à afficher. */
export async function definirPinCommerce(partenaireId: string, pin: string): Promise<string | null> {
  if (!/^\d{4}$/.test(pin)) return '4 chiffres'
  const r = await supabase.rpc('partenaire_pin_definir', { p_partenaire: partenaireId, p_pin: pin })
  if (rpcAbsente(r.error)) {
    const { error } = await supabase.from('partenaires').update({ code_pin: pin }).eq('id', partenaireId)
    return error ? 'Non enregistré' : null
  }
  if (r.error) return /42501|permission denied|acces refuse/i.test(`${r.error.code ?? ''} ${r.error.message ?? ''}`) ? 'Session expirée : reconnectez-vous.' : 'Non enregistré'
  const d = r.data as { ok?: boolean; message?: string } | null
  if (d && d.ok === false) return d.message || 'Non enregistré'
  return null
}

/** Lecture du PIN dans un composant client. `null` = en cours de chargement. `recharger()` après un changement. */
export function usePinCommerce(partenaireId: string | null | undefined): { lecture: LecturePin | null; recharger: () => void } {
  const [lecture, setLecture] = useState<LecturePin | null>(null)
  const [tour, setTour] = useState(0)
  useEffect(() => {
    let vivant = true
    setLecture(null)
    lirePinCommerce(partenaireId).then(l => { if (vivant) setLecture(l) }).catch(() => { if (vivant) setLecture({ pin: null, etat: 'erreur' }) })
    return () => { vivant = false }
  }, [partenaireId, tour])
  return { lecture, recharger: () => setTour(t => t + 1) }
}
