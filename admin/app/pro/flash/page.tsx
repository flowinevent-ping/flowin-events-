import type { Metadata } from 'next'
import ProShell from '@/components/pro/ProShell'
import OffreFlashPro from '@/components/pro/OffreFlashPro'
import { supabase } from '@/lib/supabase'
import { lireFichePro } from '@/lib/proFiche'

export const metadata: Metadata = { title: 'Offre flash · Flowin Pro' }
export const dynamic = 'force-dynamic'

/** NOUVELLE OFFRE FLASH (09/12/2026) : ouverte depuis l'accueil /pro. */
export default async function Page({ searchParams }: { searchParams: { pro?: string } }) {
  const proId = searchParams.pro ?? ''
  let nom = 'Mon établissement'
  if (proId) {
    const { fiche, repli } = await lireFichePro(proId)
    if (repli) {
      const { data } = await supabase.from('pros').select('nom').eq('id', proId).maybeSingle()
      if (data?.nom) nom = data.nom
    } else if (fiche?.nom) nom = fiche.nom
  }
  return (
    <ProShell proName={nom} proId={proId} active="flash">
      <OffreFlashPro proId={proId} nom={nom} />
    </ProShell>
  )
}
