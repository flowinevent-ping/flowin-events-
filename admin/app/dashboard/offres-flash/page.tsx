'use client'

/**
 * OFFRES FLASH (Super Admin, maquette validée par Romain le 09/12/2026).
 * En cours / Terminées ; par offre : 3 interrupteurs Carte / Appli / Parcours et l'état En ligne / À valider
 * (un toucher bascule ; « À valider » coupe la diffusion). Fin automatique à l'heure : une offre dont l'heure de fin est passée va dans « Terminées ».
 * 13/12 : produit, catégorie, quantités restantes, favoris prévenus, temps restant (sql/2026-12-13-offres-flash-v2.sql). Vues : non disponibles (aucune mesure en base).
 * Table : sql/2026-12-09-offres-flash.sql (écriture réservée au Super Admin par RLS).
 */
import { useEffect, useMemo, useState } from 'react'
import { estDemo } from '@/lib/demo'
import {
  CANAUX, horaire, enCours, libelleLimite, libelleOffre, chrono, LIBELLE_CATEGORIE,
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

  const onglet_ = (on: boolean) => ({
    height: 40, padding: '0 14px', borderRadius: 20, fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, cursor: 'pointer',
    background: on ? ENCRE : '#fff', color: on ? '#fff' : ENCRE, border: on ? 'none' : `1.5px solid ${BORD}`,
  } as const)

  const puce = (on: boolean) => ({
    height: 32, padding: '0 10px', borderRadius: 16, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 800, cursor: 'pointer',
    background: on ? ENCRE : '#fff', color: on ? '#fff' : ENCRE, border: on ? 'none' : `1.5px solid ${BORD}`,
  } as const)

  return (
    <div data-offres-flash-sa className="flash-sa" style={{ color: ENCRE, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ background: '#fff', border: '1px solid #E2DED8', borderRadius: 24, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div role="tablist" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontSize: 26, fontWeight: 800, flex: 1, minWidth: 160 }}>Offres flash</h2>
          <button type="button" role="tab" aria-selected={onglet === 'cours'} data-onglet-cours onClick={() => setOnglet('cours')} style={onglet_(onglet === 'cours')}>En cours · {cours.length}</button>
          <button type="button" role="tab" aria-selected={onglet === 'finies'} data-onglet-finies onClick={() => setOnglet('finies')} style={onglet_(onglet === 'finies')}>Terminées</button>
        </div>

        {l === null && <div style={{ fontSize: 13, color: GRIS }}>Chargement…</div>}
        {l !== null && indispo && <div data-flash-indispo style={{ fontSize: 14, color: GRIS }}>Bientôt disponible : activation en cours</div>}
        {erreur && <div role="alert" style={{ fontSize: 13.5, fontWeight: 700, color: '#B91C1C' }}>{erreur}</div>}
        {l !== null && !indispo && vues.length === 0 && <div style={{ fontSize: 14, color: GRIS }}>{onglet === 'cours' ? 'Aucune offre en cours.' : 'Aucune offre terminée.'}</div>}

        {vues.length > 0 && (
          <div className="flash-ligne flash-entete" aria-hidden style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: GRIS, padding: '0 14px' }}>
            <span>OFFRE</span><span>HORAIRE</span><span>DIFFUSION</span><span>ÉTAT</span>
          </div>
        )}
        {vues.map(o => {
          const fini = onglet === 'finies'
          return (
            <div key={o.id} data-offre={o.id} className="flash-ligne" style={{ background: '#F6F3EE', borderRadius: 16, padding: 14, opacity: occupe === o.id ? .6 : 1 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{libelleOffre(o)}</div>
                <div style={{ fontSize: 13, color: GRIS }}>{[o.commerce, o.categorie ? (LIBELLE_CATEGORIE[o.categorie] || o.categorie) : '', o.quantite ? `${o.quantite_restante ?? o.quantite} restante${(o.quantite_restante ?? o.quantite) > 1 ? 's' : ''} sur ${o.quantite}` : '', o.limite ? libelleLimite(o.limite).toLowerCase() : '', o.prevenir_favoris ? 'favoris prévenus' : '', !fini ? chrono(o.fin, maintenant) : ''].filter(Boolean).join(' · ')}</div>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{horaire(o.debut, o.fin, new Date(maintenant))}</div>
              <div role="group" aria-label="Diffusion" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {CANAUX.map(c => (
                  <button key={c.id} type="button" aria-pressed={o[c.id]} data-canal={c.id} disabled={fini}
                    onClick={() => changer(o, { [c.id]: !o[c.id] } as Partial<Pick<OffreFlash, Canal>>)} style={{ ...puce(o[c.id]), cursor: fini ? 'default' : 'pointer' }}>{c.label}</button>
                ))}
              </div>
              {fini
                ? <span style={{ fontSize: 13, fontWeight: 800, color: GRIS }}>Terminée</span>
                : <button type="button" data-etat={o.statut} onClick={() => changer(o, { statut: o.statut === 'en_ligne' ? 'a_valider' : 'en_ligne' })}
                    style={{ height: 40, borderRadius: 20, fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer',
                      ...(o.statut === 'en_ligne' ? { background: VERT, color: '#fff', border: 'none' } : { background: '#fff', color: ENCRE, border: `1.5px solid ${BORD}` }) }}>
                    {o.statut === 'en_ligne' ? 'En ligne' : 'À valider'}
                  </button>}
            </div>
          )
        })}
        <div style={{ fontSize: 13.5, color: GRIS, lineHeight: 1.45, marginTop: 8 }}>Un toucher sur Carte, Appli ou Parcours active ou coupe la diffusion. L’offre s’arrête seule à l’heure de fin.</div>
      </div>
      <style>{`
        .flash-ligne{display:grid;grid-template-columns:2fr 1fr 1.6fr 0.9fr;gap:12px;align-items:center}
        @media (max-width:760px){.flash-ligne{grid-template-columns:1fr}.flash-entete{display:none}.flash-sa > div{padding:18px !important}}
      `}</style>
    </div>
  )
}
