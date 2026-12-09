import type { Metadata } from 'next'
import { supabase } from '@/lib/supabase'
import { lireFichePro } from '@/lib/proFiche'
import ProShell from '@/components/pro/ProShell'
import HistoriqueCommandes from '@/components/pro/HistoriqueCommandes'
import ListeFactures from '@/components/pro/ListeFactures'
import { fetchOperationsPro } from '@/lib/operations'
import { H1, SUB } from '@/lib/proui'

export const metadata: Metadata = { title: 'Mes commandes et factures — Flowin Pro' }
export const dynamic = 'force-dynamic'

/** MES COMMANDES ET FACTURES (31/10) : historique, contrat signe et facture en PDF, rappel de virement. */
export default async function Page({ searchParams }: { searchParams: { pro?: string } }) {
  const proId = searchParams.pro ?? ''
  let nom = 'Mon établissement'
  if (proId) {
    /* Sécurité pros (21/11) : nom par la fiche publique (RPC) ; RPC absente : lecture directe. */
    const { fiche, repli } = await lireFichePro(proId)
    if (repli) {
      const { data } = await supabase.from('pros').select('nom').eq('id', proId).maybeSingle()
      if (data?.nom) nom = data.nom
    } else if (fiche?.nom) nom = fiche.nom
  }
  /* Bons de commande et factures des opérations (Super Event Nuits du Sud, etc.) : tables `bons_commande`
     et `factures`, distinctes des commandes d'animation. Avant, cette page ne les montrait jamais. */
  const ops = proId ? await fetchOperationsPro(proId) : null
  return (
    <ProShell proName={nom} proId={proId} active="commandes">
      <h1 style={H1}>Mes commandes et factures</h1>
      <div style={{ ...SUB, marginBottom: 14 }}>Vos commandes, vos bons de commande et vos factures, avec leur état de paiement.</div>
      {ops && ops.operations.some(o => !!o.contrat) && (
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 15, fontWeight: 900, margin: '4px 0 10px' }}>Super Events : bons de commande et factures</div>
          <ListeFactures operations={ops.operations} />
        </div>
      )}
      {proId ? <HistoriqueCommandes proId={proId} /> : null}
    </ProShell>
  )
}
