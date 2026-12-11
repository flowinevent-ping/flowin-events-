'use client'

import { DashboardProvider } from '@/contexts/DashboardContext'
import Sidebar from '@/components/dashboard/Sidebar'
import Drawer from '@/components/dashboard/Drawer'
import GardeSA from '@/components/dashboard/GardeSA'
import ChargeurDonneesSA from '@/components/dashboard/ChargeurDonneesSA'
import TablesMobiles from '@/components/dashboard/TablesMobiles'
import { RetourEcran } from '@/components/dashboard/AccesSuperAdmin'
import type { FlowinJoueur, FlowinEvent, FlowinPartenaire, FlowinPro, FlowinLot } from '@/lib/types'

interface Props {
  children: React.ReactNode
  initialJoueurs: FlowinJoueur[]
  initialEvents: FlowinEvent[]
  initialPartenaires: FlowinPartenaire[]
  initialPros: FlowinPro[]
  initialLots: FlowinLot[]
}

export default function DashboardShell({
  children,
  initialJoueurs,
  initialEvents,
  initialPartenaires,
  initialPros,
  initialLots,
}: Props) {
  return (
    <DashboardProvider
      initialJoueurs={initialJoueurs}
      initialEvents={initialEvents}
      initialPartenaires={initialPartenaires}
      initialPros={initialPros}
      initialLots={initialLots}
    >
      {/* Jetons de theme communs (accent violet) : public/flowin-theme.css */}
      <link rel="stylesheet" href="/flowin-theme.css" />
      <GardeSA>
        <div className="sa-shell">
          <ChargeurDonneesSA />
          <Sidebar />
          <div className="sa-main">
            <RetourEcran />
            {children}
          </div>
          <Drawer />
          <TablesMobiles />
        </div>
      </GardeSA>
    </DashboardProvider>
  )
}
