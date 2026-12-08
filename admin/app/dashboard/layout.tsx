import type { Metadata } from 'next'
import './globals.css'
import '@/styles/sa-kanban.css'
import DashboardShell from './DashboardShell'
import {
  fetchAllJoueurs, fetchAllEvents, fetchAllPartenaires,
  fetchAllPros, fetchAllLots
} from '@/lib/dashboard'

/* Jamais de copie figée au build : chaque ouverture relit la base (les events créés ou supprimés
   après le déploiement apparaissaient pas). Les listes fermées en anonyme sont relues dans le
   navigateur par ChargeurDonneesSA. */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: { default: 'Flowin Dashboard', template: '%s | Flowin' },
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [joueurs, events, partenaires, pros, lots] = await Promise.all([
    fetchAllJoueurs(),
    fetchAllEvents(),
    fetchAllPartenaires(),
    fetchAllPros(),
    fetchAllLots(),
  ])

  return (
    <DashboardShell
      initialJoueurs={joueurs}
      initialEvents={events}
      initialPartenaires={partenaires}
      initialPros={pros}
      initialLots={lots}
    >
      {children}
    </DashboardShell>
  )
}
