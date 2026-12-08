'use client'
import { useEffect, useState } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { fetchAllJoueurs, fetchAllPros, fetchAllEvents, fetchAllPartenaires, fetchAllLots } from '@/lib/dashboard'
import { sessionSAFraiche, LIEN_CONNEXION_SA } from '@/lib/supabase'

/**
 * Recharge, dans le navigateur et avec le jeton Super Admin, toutes les listes du dashboard.
 * Le layout les lit côté serveur avec la clé publique : depuis la fermeture de la lecture anonyme
 * (joueurs, pros, etc.), il recevait des listes vides et tout le CRM s'affichait à 0.
 * Les events, partenaires et lots sont relus aussi : la copie serveur peut être ancienne.
 * Si la lecture échoue (session absente ou refusée), un bandeau le dit au lieu d'afficher des 0.
 */
export default function ChargeurDonneesSA() {
  const { setJoueurs, setPros, setEvents, setPartenaires, setLots } = useDashboard()
  const [alerte, setAlerte] = useState<string | null>(null)

  useEffect(() => {
    let vivant = true
    ;(async () => {
      if (!(await sessionSAFraiche())) { if (vivant) setAlerte('Session Super Admin absente ou expirée : les pros et les joueurs ne peuvent pas se charger.'); return }
      const [j, p, e, pa, l] = await Promise.all([fetchAllJoueurs(), fetchAllPros(), fetchAllEvents(), fetchAllPartenaires(), fetchAllLots()])
      if (!vivant) return
      if (j.length > 0) setJoueurs(j)
      if (p.length > 0) setPros(p)
      if (e.length > 0) setEvents(e)
      if (pa.length > 0) setPartenaires(pa)
      if (l.length > 0) setLots(l)
      if (j.length === 0 || p.length === 0) setAlerte('Les pros ou les joueurs n’ont pas pu être lus avec votre session. Reconnectez-vous.')
    })()
    return () => { vivant = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!alerte) return null
  return (
    <div role="alert" style={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 60, background: '#FEF3C7', color: '#7A4B00', border: '1px solid #F59E0B', borderRadius: 12, padding: '12px 14px', fontSize: 14, fontWeight: 700, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span>{alerte}</span>
      <a href={`${LIEN_CONNEXION_SA}?next=${typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname) : '/dashboard'}`}
        style={{ background: '#3B5CC4', color: '#fff', borderRadius: 10, padding: '10px 14px', textDecoration: 'none', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
        Se reconnecter
      </a>
    </div>
  )
}
