'use client'

/**
 * OFFRES FLASH (Super Admin, maquette validée par Romain le 09/12/2026).
 * En cours / Terminées ; par offre : 3 interrupteurs Carte / Appli / Parcours et l'état En ligne / À valider
 * (un toucher bascule ; « À valider » coupe la diffusion). Fin automatique à l'heure : une offre dont l'heure de fin est passée va dans « Terminées ».
 * Table : sql/2026-12-09-offres-flash.sql (écriture réservée au Super Admin par RLS).
 */
import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/dashboard/DashboardUI'
import { estDemo } from '@/lib/demo'
import {
  CANAUX, LIBELLE_TYPE_FLASH, horaire, tempsRestant, enCours, libelleLimite,
  listerToutesOffres, modifierOffre, type OffreFlash, type Canal,
} from '@/lib/offresFlash'

const ENCRE = '#1B3A5C'
const GRIS = '#5B6B7C'
const BORD = '#D7D2CA'
const VERT = '#2F7D4F'

function demo(): OffreFlash[] {
  const t = Date.now(), iso = (m: number) => new Date(t + m * 60000).toISOString()
  return [
    { id: 'd1', pro_id: 'demo', commerce: 'Commerce démo A', type: 'invendus', texte: 'Démo : viennoiseries -50 %', debut: iso(-20), fin: iso(70), limite: null, diffusion_carte: true, diffusion_appli: true, diffusion_parcours: false, statut: 'en_ligne', created_at: iso(-30) },
    { id: 'd2', pro_id: 'demo', commerce: 'Commerce démo B', type: 'premiers', texte: 'Démo : un café offert', debut: iso(10), fin: iso(120), limite: 15, diffusion_carte: true, diffusion_appli: false, diffusion_parcours: false, statut: 'a_valider', created_at: iso(-5) },
  ]
}

export default function PageOffresFlash() {
  const [l, setL] = useState<OffreFlash[] | null>(null)
  const [indispo, setIndispo] = useState(false)
  const [erreur, setErreur] = useState('')
  const [onglet, setOnglet] = useState<'cours' | 'finies'>('cours')
  const [occupe, setOccupe] = useState('')
  const [maintenant, setMaintenant] = useState(Date.now())

  async function recharger() {
    if (estDemo()) { setL(demo()); return }
    const r = await listerToutesOffres()
    setL(r.liste); setIndispo(r.indisponible); setErreur(r.indisponible ? '' : r.erreur ?? '')
  }
  useEffect(() => {
    recharger()
    const t = window.setInterval(() => setMaintenant(Date.now()), 30000)
    return () => window.clearInterval(t)
  }, [])

  const cours = useMemo(() => (l ?? []).filter(o => enCours(o, maintenant)).sort((a, b) => a.fin.localeCompare(b.fin)), [l, maintenant])
  const finies = useMemo(() => (l ?? []).filter(o => !enCours(o, maintenant)), [l, maintenant])
  const vues = onglet === 'cours' ? cours : finies

  async function changer(o: OffreFlash, champs: Partial<Pick<OffreFlash, Canal | 'statut'>>) {
    setErreur('')
    setL(x => (x ?? []).map(y => y.id === o.id ? { ...y, ...champs } : y))
    if (estDemo()) return
    setOccupe(o.id)
    const ok = await modifierOffre(o.id, champs)
    setOccupe('')
    if (!ok) { setErreur('Modification non enregistrée. Session Super Admin à vérifier.'); recharger() }
  }

  const puce = (on: boolean) => ({
    minHeight: 36, padding: '0 12px', borderRadius: 18, fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer',
    background: on ? ENCRE : '#fff', color: on ? '#fff' : ENCRE, border: on ? `1.5px solid ${ENCRE}` : `1.5px solid ${BORD}`,
  } as const)

  return (
    <div data-offres-flash-sa style={{ color: ENCRE }}>
      <PageHeader title="Offres flash" subtitle="Le commerce lance, vous diffusez. L’offre s’arrête seule à l’heure de fin." />
      <div role="tablist" style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button type="button" role="tab" aria-selected={onglet === 'cours'} data-onglet-cours onClick={() => setOnglet('cours')} style={{ ...puce(onglet === 'cours'), minHeight: 40 }}>En cours · {cours.length}</button>
        <button type="button" role="tab" aria-selected={onglet === 'finies'} data-onglet-finies onClick={() => setOnglet('finies')} style={{ ...puce(onglet === 'finies'), minHeight: 40 }}>Terminées · {finies.length}</button>
      </div>

      {l === null && <div style={{ fontSize: 13, color: GRIS }}>Chargement…</div>}
      {l !== null && indispo && <div data-flash-indispo style={{ fontSize: 14, color: GRIS }}>Bientôt disponible : activation en cours</div>}
      {erreur && <div role="alert" style={{ fontSize: 13.5, fontWeight: 700, color: '#B91C1C', marginBottom: 10 }}>{erreur}</div>}
      {l !== null && !indispo && vues.length === 0 && <div style={{ fontSize: 14, color: GRIS }}>{onglet === 'cours' ? 'Aucune offre en cours.' : 'Aucune offre terminée.'}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {vues.map(o => {
          const fini = onglet === 'finies'
          return (
            <div key={o.id} data-offre={o.id} className="flash-ligne" style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 16, padding: 14, opacity: occupe === o.id ? .6 : 1 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{o.texte}</div>
                <div style={{ fontSize: 13, color: GRIS }}>{o.commerce} · {LIBELLE_TYPE_FLASH[o.type]}{o.limite ? ` · ${libelleLimite(o.limite)}` : ''}</div>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                {horaire(o.debut, o.fin, new Date(maintenant))}
                {!fini && <div style={{ fontSize: 12.5, color: GRIS, fontWeight: 600 }}>{tempsRestant(o.debut, o.fin, maintenant)}</div>}
              </div>
              <div role="group" aria-label="Diffusion" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {CANAUX.map(c => (
                  <button key={c.id} type="button" aria-pressed={o[c.id]} data-canal={c.id} disabled={fini}
                    onClick={() => changer(o, { [c.id]: !o[c.id] } as Partial<Pick<OffreFlash, Canal>>)} style={{ ...puce(o[c.id]), cursor: fini ? 'default' : 'pointer' }}>{c.label}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                {fini
                  ? <span style={{ fontSize: 13, fontWeight: 800, color: GRIS }}>Terminée</span>
                  : <button type="button" data-etat={o.statut} onClick={() => changer(o, { statut: o.statut === 'en_ligne' ? 'a_valider' : 'en_ligne' })}
                      style={{ minHeight: 40, minWidth: 104, borderRadius: 20, fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer',
                        ...(o.statut === 'en_ligne' ? { background: VERT, color: '#fff', border: `1.5px solid ${VERT}` } : { background: '#fff', color: ENCRE, border: `1.5px solid ${BORD}` }) }}>
                      {o.statut === 'en_ligne' ? 'En ligne' : 'À valider'}
                    </button>}
              </div>
            </div>
          )
        })}
      </div>
      <style>{`
        .flash-ligne{display:grid;grid-template-columns:2fr 1fr 1.6fr auto;gap:12px;align-items:center}
        @media (max-width:760px){.flash-ligne{grid-template-columns:1fr}}
      `}</style>
    </div>
  )
}
