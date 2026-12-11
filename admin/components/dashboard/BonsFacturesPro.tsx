'use client'

/**
 * FICHE PRO (SA) — onglet « Bons et factures » (audit Super Admin, lot 2).
 * Tout est lisible sans rien deplier : une ligne par operation (bon, facture,
 * paiement), puis les commandes Animation du pro avec leur facture en PDF.
 * Aucune valeur devinee : sans donnee, « Non renseigné ».
 */
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { libelleStatutBon, libellePaiement, type DonneesOperation } from '@/lib/operations'
import { useOperationsPro, Pastille, Vide, btn } from '@/components/operations/BlocsOperations'
import { operationsRangees } from '@/lib/rangementOperations'
import { ACCENT_ANIM, ACCENT_SUPER } from '@/lib/charte'
import { chargerCommandes, statutAffiche, LIBELLE_STATUT, eur, dateFr, type ResultatCommandes } from '@/lib/commandesPro'
import { telechargerFacture } from '@/lib/pdfCommande'
import type { Facture } from '@/lib/documentsAnimation'

const MUT = 'var(--sa-muted, #64748B)'
const BRD = 'var(--sa-border, #E2E8F0)'
const carte: React.CSSProperties = { background: 'var(--sa-card, #fff)', border: `1px solid ${BRD}`, borderRadius: 12, padding: '10px 12px', marginBottom: 10 }
const etiquette: React.CSSProperties = { fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.06em', color: MUT, marginBottom: 3 }
const cellule: React.CSSProperties = { flex: '1 1 150px', minWidth: 0 }
const titre: React.CSSProperties = { fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: MUT, margin: '0 0 8px' }
const lien: React.CSSProperties = { ...btn, minHeight: 44, display: 'inline-flex', alignItems: 'center', marginTop: 5 }

const tonPaiement = (l: string) => (l === 'Payé' ? 'ok' : l === 'Non renseigné' ? 'neutre' : 'warn') as 'ok' | 'neutre' | 'warn'
const tonBon = (l: string) => (l === 'Signé' || l === 'Facturé' ? 'ok' : l === 'Envoyé' ? 'acc' : 'neutre') as 'ok' | 'acc' | 'neutre'

function LigneOperation({ op, partenaireId, onChange }: { op: DonneesOperation; partenaireId: string | null; onChange: () => void }) {
  const c = op.contrat
  const bons = c?.bons ?? []
  const paiement = libellePaiement(c?.statutPaiement)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  async function majPaiement(v: string) {
    /* Meme regle que ContenuContrat : super event = paiement du commerce (partenaires),
       animation = paiement de l event. */
    setOccupe(true); setErreur('')
    const { error } = c?.source === 'commerce'
      ? (partenaireId ? await supabase.from('partenaires').update({ statut_paiement: v }).eq('id', partenaireId) : { error: { message: 'pas de fiche commerce' } })
      : await supabase.from('events').update({ paiement_statut: v }).in('id', op.stations.map(st => st.id))
    setOccupe(false)
    if (error) { setErreur('Mise à jour impossible.'); return }
    onChange()
  }
  const p = new URLSearchParams()
  if (op.type === 'super') p.set('se', op.id)
  else p.set('ev', op.stations[0]?.id ?? op.id)
  if (partenaireId) p.set('pt', partenaireId)
  return (
    <div data-ligne-operation style={{ ...carte, borderLeft: `4px solid ${op.type === 'super' ? ACCENT_SUPER : ACCENT_ANIM}` }}>
      <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 8 }}>{op.nom}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 14px' }}>
        {bons.length === 0 && (
          <div style={cellule}>
            <div style={etiquette}>Bon</div>
            <div style={{ fontSize: 13, color: MUT }}>Aucun bon</div>
            <a style={lien} target="_blank" rel="noreferrer" href={`/bon-commande-nds.html?${p.toString()}`}>Créer un bon</a>
          </div>
        )}
        {bons.map(bn => {
          const st = libelleStatutBon(bn.statut, bn.factureNumero)
          return (
            <div key={bn.id} style={{ display: 'contents' }}>
              <div style={cellule}>
                <div style={etiquette}>Bon</div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{bn.id}</div>
                <div style={{ fontSize: 12.5, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 2 }}>
                  <span>{bn.montantTtc != null ? `${eur(bn.montantTtc)} TTC` : 'Montant non renseigné'}</span>
                  <Pastille ton={tonBon(st)}>{st}</Pastille>
                </div>
                <a style={lien} target="_blank" rel="noreferrer" href={`/bon-commande-nds.html?id=${encodeURIComponent(bn.id)}`}>Voir le bon</a>
              </div>
              <div style={cellule}>
                <div style={etiquette}>Facture</div>
                <div style={{ fontSize: 13, fontWeight: bn.factureNumero ? 700 : 400, color: bn.factureNumero ? undefined : MUT }}>{bn.factureNumero ?? 'Non émise'}</div>
                {/* &edit=1 : la facture est en lecture seule par defaut, seul le SA peut la modifier. */}
                <a style={lien} target="_blank" rel="noreferrer"
                  href={bn.factureNumero ? `/facture-nds.html?num=${encodeURIComponent(bn.factureNumero)}&edit=1` : `/facture-nds.html?devis=${encodeURIComponent(bn.id)}`}>
                  {bn.factureNumero ? 'Voir la facture' : 'Préparer la facture'}
                </a>
              </div>
            </div>
          )
        })}
        <div style={cellule}>
          <div style={etiquette}>Paiement</div>
          <Pastille ton={tonPaiement(paiement)}>{paiement}</Pastille>
          <div>
            {paiement === 'Payé'
              ? <button style={lien} disabled={occupe} onClick={() => majPaiement('en_attente')}>Remettre en attente</button>
              : <button style={lien} disabled={occupe} onClick={() => majPaiement('valide')}>Marquer payé</button>}
          </div>
          {erreur && <div style={{ fontSize: 12, color: '#B45309', fontWeight: 700, marginTop: 4 }}>{erreur}</div>}
        </div>
      </div>
    </div>
  )
}

function CommandesAnimation({ proId }: { proId: string }) {
  const [r, setR] = useState<ResultatCommandes | null>(null)
  const [pdfKo, setPdfKo] = useState('')
  useEffect(() => {
    let vivant = true
    setR(null)
    chargerCommandes(proId).then(x => { if (vivant) setR(x) }).catch(() => { if (vivant) setR({ etat: 'erreur', commandes: [], factures: {} }) })
    return () => { vivant = false }
  }, [proId])
  async function pdf(f: Facture) {
    setPdfKo('')
    try { await telechargerFacture(f) } catch { setPdfKo('PDF indisponible.') }
  }
  return (
    <>
      <div style={{ ...titre, marginTop: 16 }}>Commandes animation</div>
      {!r && <Vide>Chargement…</Vide>}
      {r && r.etat !== 'ok' && <Vide>{r.etat === 'sans-session' ? 'Session expirée : reconnectez-vous.' : 'Lecture impossible.'}</Vide>}
      {r && r.etat === 'ok' && r.commandes.length === 0 && <Vide>Aucune commande animation.</Vide>}
      {r && r.etat === 'ok' && r.commandes.map(c => {
        const factures = r.factures[c.id] ?? []
        const st = statutAffiche(c)
        const paye = st === 'paye' || st === 'documents' || !!c.paiement_valide_le
        return (
          <div key={c.id} data-commande-animation style={{ ...carte, borderLeft: `4px solid ${ACCENT_ANIM}` }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 14px' }}>
              <div style={cellule}>
                <div style={etiquette}>Commande</div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{c.id}</div>
                <div style={{ fontSize: 12.5, marginTop: 2 }}>{eur(c.montant_ttc)} TTC · {dateFr(c.created_at)}</div>
              </div>
              <div style={cellule}>
                <div style={etiquette}>Facture</div>
                {factures.length === 0 && <div style={{ fontSize: 13, color: MUT }}>{c.facture_numero ?? 'Non émise'}</div>}
                {factures.map(f => (
                  <div key={f.numero}>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{f.numero}</div>
                    <button style={lien} onClick={() => pdf(f)}>Facture PDF</button>
                  </div>
                ))}
              </div>
              <div style={cellule}>
                <div style={etiquette}>Paiement</div>
                <Pastille ton={paye ? 'ok' : st === 'annulee' ? 'neutre' : 'warn'}>{paye ? 'Payé' : st === 'attente' ? 'En attente' : LIBELLE_STATUT[st]}</Pastille>
              </div>
            </div>
          </div>
        )
      })}
      {pdfKo && <div style={{ fontSize: 12, color: '#B45309', fontWeight: 700 }}>{pdfKo}</div>}
    </>
  )
}

export default function BonsFacturesPro({ proId }: { proId: string }) {
  const { data, recharger } = useOperationsPro(proId)
  return (
    <>
      <div style={titre}>Opérations</div>
      {!data && <Vide>Chargement…</Vide>}
      {data && data.operations.length === 0 && <Vide>Aucune opération.</Vide>}
      {/* Les operations qui ont un bon d abord : c est ce que l on vient chercher ici. */}
      {data && operationsRangees(data.operations).slice().sort((a, b) => Number(!!b.contrat?.bons.length) - Number(!!a.contrat?.bons.length)).map(op => (
        <LigneOperation key={op.cle} op={op} partenaireId={data.partenaire?.id ?? null} onChange={recharger} />
      ))}
      <CommandesAnimation proId={proId} />
    </>
  )
}
