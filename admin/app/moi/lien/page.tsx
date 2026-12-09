'use client'
/**
 * Lien PERSONNEL du participant (09/12/2026, e-mail « Ton compte Flowin est prêt » + QR du PDF), valable 30 jours.
 * Même effet que la connexion par lien e-mail (lib/connexionJoueur.ts) : l'id du joueur est mémorisé dans le
 * téléphone, puis /moi. Jeton lu par la RPC joueur_par_lien (sql/2026-12-09-liens-compte-participant.sql).
 */
import { useEffect, useState } from 'react'
import { supabasePublic } from '@/lib/supabase'
import { rememberJoueur } from '@/lib/parcours'
import ConnexionEmail from '@/components/joueur/ConnexionEmail'

export default function LienCompte() {
  const [etat, setEtat] = useState<'attente' | 'apercu' | 'expire'>('attente')

  useEffect(() => {
    const j = new URLSearchParams(window.location.search).get('j') || ''
    if (j === 'apercu') { setEtat('apercu'); return }
    if (!/^[a-f0-9]{32}$/.test(j)) { setEtat('expire'); return }
    supabasePublic.rpc('joueur_par_lien', { p_jeton: j }).then(({ data, error }) => {
      const l = (Array.isArray(data) ? data[0] : data) as { id?: string; prenom?: string | null; email?: string | null } | null
      if (error || !l || !l.id) { setEtat('expire'); return }
      try { localStorage.removeItem('flowin_joueur') } catch { /* */ }
      rememberJoueur(l.id, l.email || '', l.prenom || '')
      window.location.replace('/moi')
    }, () => setEtat('expire'))
  }, [])

  return (
    <div data-etat={etat} style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24, background: '#f4f5f8', color: '#141a26', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 340, width: '100%' }}>
        {etat === 'attente' && <div style={{ fontSize: 16, fontWeight: 700 }}>Ouverture de ton compte…</div>}
        {etat === 'apercu' && <div style={{ fontSize: 18, fontWeight: 800 }}>Ceci est un aperçu : le vrai lien est personnel.</div>}
        {etat === 'expire' && (<>
          <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Lien expiré</div>
          <div style={{ fontSize: 14, color: '#5a6071', marginBottom: 14 }}>Reçois un nouveau lien :</div>
          <ConnexionEmail />
        </>)}
      </div>
    </div>
  )
}
