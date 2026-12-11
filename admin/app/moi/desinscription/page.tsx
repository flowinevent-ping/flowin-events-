'use client'
/**
 * Désinscription (lien en bas de l'e-mail « Ton compte Flowin est prêt », 09/12/2026) : un bouton, pas d'effet à
 * l'ouverture (les filtres anti-spam ouvrent les liens). RPC desinscrire_par_lien : consentement retiré.
 */
import { useState } from 'react'
import { supabasePublic } from '@/lib/supabase'

export default function Desinscription() {
  const [etat, setEtat] = useState<'' | 'envoi' | 'ok' | 'erreur'>('')

  async function confirmer() {
    const j = new URLSearchParams(window.location.search).get('j') || ''
    if (!/^[a-f0-9]{32}$/.test(j)) { setEtat('erreur'); return }
    setEtat('envoi')
    const { data, error } = await supabasePublic.rpc('desinscrire_par_lien', { p_jeton: j })
    setEtat(!error && data === true ? 'ok' : 'erreur')
  }

  return (
    <div data-etat={etat || 'question'} style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24, background: '#f4f5f8', color: '#141a26', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 340, width: '100%' }}>
        {etat === 'ok' ? <div style={{ fontSize: 18, fontWeight: 800 }}>C&apos;est fait : tu ne recevras plus nos messages.</div> : (<>
          <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>Ne plus recevoir les messages de Flowin ?</div>
          <button type="button" onClick={confirmer} disabled={etat === 'envoi'}
            style={{ width: '100%', minHeight: 48, borderRadius: 24, border: 'none', background: '#1B3A5C', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Me désinscrire</button>
          {etat === 'erreur' && <div role="alert" style={{ marginTop: 12, color: '#B91C1C', fontSize: 14 }}>Lien invalide ou service indisponible. Réessaie plus tard.</div>}
        </>)}
      </div>
    </div>
  )
}
