'use client'

/**
 * CREER UN SUPER EVENT — cote Super Admin.
 *
 * Meme parcours unique que l espace pro (components/creation/ParcoursCreation),
 * ouvert directement sur « Creer un super event » : titre Super Event, accent
 * orange de la charte. Rendu ICI (plus de redirection vers /dashboard/wizard-event) :
 * le menu garde « Creer un super event » allume, dans le groupe Super events.
 * Pre-saisie par l URL conservee : ?nom= ?d= ?f= ?module= ?pro=
 * L ancien assistant reste joignable sur /dashboard/wizard-super-event/ancien.
 */
import { Suspense } from 'react'
import ParcoursCreationSA from '@/components/creation/ParcoursCreationSA'
import { CHARTE_PRO as C, POLICE_PRO } from '@/lib/charte'

export default function Page() {
  return (
    <div className="sa-page" style={{ background: C.fond, fontFamily: POLICE_PRO, color: C.texte, padding: '24px 28px 40px', minHeight: '100vh' }}>
      <Suspense fallback={<div className="sa-muted" style={{ fontSize: 13 }}>Chargement…</div>}>
        <ParcoursCreationSA typeInitial="super" />
      </Suspense>
    </div>
  )
}
