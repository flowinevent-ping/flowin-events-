import type { Metadata } from 'next'
import FicheCommerce from './FicheCommerce'

export const metadata: Metadata = { title: 'Commerce · Flowin', description: 'Le commerce, ses offres flash et son jeu.' }
export const dynamic = 'force-dynamic'

/** FICHE COMMERCE (13/12/2026) : profil, offres flash en direct, jeu du moment, cœur, itinéraire. ?alerte=1 : écran « Offre flash en direct ». */
export default function Page({ params }: { params: { cle: string } }) {
  return <FicheCommerce cle={params.cle} />
}
