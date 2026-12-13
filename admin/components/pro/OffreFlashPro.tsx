'use client'

/**
 * OFFRES FLASH, côté pro (maquette « Offres flash, version complète », Romain, 13/12/2026).
 * Publier en 3 appuis au plus hors saisie : (durée, déjà sur 1 h 30), catégorie, « Lancer l'offre flash ».
 * Pilote : l'offre est EN LIGNE tout de suite (plus de validation Flowin) ; le Super Admin peut couper un canal.
 * Après le lancement : « En ligne, voici ce que voient vos clients » (aperçu identique à la carte, compte à rebours vivant).
 * « Mes offres flash » : temps restant, restantes (-1 par vente), Prolonger (+30 min, 24 h au plus), Arrêter.
 * Table et RPC : sql/2026-12-13-offres-flash-v2.sql. Démo (?demo=1) : rien n'est enregistré.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { estDemo } from '@/lib/demo'
import {
  TYPES_FLASH, CATEGORIES_FLASH, DUREES_FLASH, ORANGE_FLASH, LIBELLE_CATEGORIE, chrono, libelleOffre, enCours,
  listerMesOffres, lancerOffre, arreterOffre, prolongerOffre, ajusterRestante, type OffreFlash, type TypeFlash,
} from '@/lib/offresFlash'

const ENCRE = '#1B3A5C'
const GRIS = '#52647A'
const BORD = '#D7D2CA'
const K_CAT = 'flowin_flash_categorie'

const champ = { height: 48, borderRadius: 12, border: `1.5px solid ${BORD}`, padding: '0 12px', fontSize: 15, fontWeight: 600, fontFamily: 'inherit', color: ENCRE, background: '#fff', width: '100%', boxSizing: 'border-box' } as const
const etiquette = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 700, color: ENCRE } as const
const puce = (on: boolean) => ({ height: 40, padding: '0 14px', borderRadius: 20, fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', background: on ? ENCRE : '#fff', color: on ? '#fff' : ENCRE, border: on ? `1.5px solid ${ENCRE}` : `1.5px solid ${BORD}` }) as const

function lire(k: string): string { try { return localStorage.getItem(k) || '' } catch { return '' } }
function ecrire(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* */ } }

/** Carte d'aperçu : ce que le participant voit (même présentation que la carte publique). */
function Apercu({ nom, produit, prix, fin, restante, categorie, vivant }: { nom: string; produit: string; prix: string; fin: string; restante: number | null; categorie: string; vivant: boolean }) {
  const [t, setT] = useState(() => Date.now())
  useEffect(() => { const i = window.setInterval(() => setT(Date.now()), 1000); return () => window.clearInterval(i) }, [])
  return (
    <div data-apercu style={{ borderRadius: 20, background: '#fff', border: `2px solid ${ORANGE_FLASH}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6, boxShadow: `0 6px 22px ${ORANGE_FLASH}33` }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: '#C2410C' }}>Offre flash{categorie ? ` · ${LIBELLE_CATEGORIE[categorie] || categorie}` : ''}</div>
      <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{produit || 'Ton produit'}{prix ? <span style={{ color: ORANGE_FLASH }}> {prix}</span> : null}</div>
      <div style={{ fontSize: 13, color: GRIS }}>{nom}</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span data-apercu-chrono style={{ background: ENCRE, color: '#fff', borderRadius: 18, padding: '6px 12px', fontWeight: 800, fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{vivant ? chrono(fin, t) : fin}</span>
        {restante !== null && <span style={{ background: '#F6F3EE', borderRadius: 18, padding: '6px 12px', fontWeight: 700, fontSize: 13.5 }}>{restante} restante{restante > 1 ? 's' : ''}</span>}
      </div>
    </div>
  )
}

export default function OffreFlashPro({ proId, nom = 'Mon commerce' }: { proId: string; nom?: string }) {
  const [type, setType] = useState<TypeFlash>('invendus')
  const [produit, setProduit] = useState('')
  const [categorie, setCategorie] = useState('')
  const [quantite, setQuantite] = useState('')
  const [prix, setPrix] = useState('')
  const [duree, setDuree] = useState(90)
  const [surMesure, setSurMesure] = useState(false)
  const [minutes, setMinutes] = useState('45')
  const [prevenir, setPrevenir] = useState(true)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [vue, setVue] = useState<'form' | 'ligne' | 'liste'>('form')
  const [derniere, setDerniere] = useState<{ produit: string; prix: string; fin: string; restante: number | null; categorie: string } | null>(null)
  const [mes, setMes] = useState<OffreFlash[]>([])
  const [indispo, setIndispo] = useState(false)
  const [t, setT] = useState(() => Date.now())

  const q = proId ? `?pro=${encodeURIComponent(proId)}` : ''

  async function recharger() {
    if (!proId || estDemo()) return
    const r = await listerMesOffres(proId)
    setMes(r.liste.filter(o => enCours(o))); setIndispo(r.indisponible)
  }
  useEffect(() => { recharger(); const c = lire(K_CAT); if (c) setCategorie(c) }, [proId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const i = window.setInterval(() => setT(Date.now()), 1000); return () => window.clearInterval(i) }, [])

  const mn = surMesure ? Math.min(1440, Math.max(5, parseInt(minutes, 10) || 0)) : duree
  const n = parseInt(quantite, 10)
  const qte = Number.isFinite(n) && n > 0 ? n : null
  const pret = produit.trim().length >= 2 && !!categorie && mn >= 5 && !!proId && (!surMesure || (parseInt(minutes, 10) || 0) >= 5)
  const finApercu = new Date(t + mn * 60000).toISOString()

  async function lancer() {
    if (!pret) return
    setEnvoi(true); setErreur('')
    const debut = new Date(), fin = new Date(debut.getTime() + mn * 60000)
    const d = { produit: produit.trim(), prix: prix.trim(), fin: fin.toISOString(), restante: qte, categorie }
    if (estDemo()) { setDerniere(d); setEnvoi(false); setVue('ligne'); return }
    const r = await lancerOffre({ pro_id: proId, type, produit, categorie, quantite: qte, prix, debut, fin, prevenir })
    setEnvoi(false)
    if (!r.ok) { setErreur(r.erreur || 'Offre non enregistrée.'); return }
    ecrire(K_CAT, categorie)
    setDerniere(d); setProduit(''); setQuantite(''); setPrix(''); setVue('ligne')
    recharger()
  }

  async function agir(f: () => Promise<boolean>) { if (estDemo()) return; await f(); recharger() }

  const titre = vue === 'form' ? <>Nouvelle<br />offre flash</> : vue === 'ligne' ? <>En ligne</> : <>Mes<br />offres flash</>

  return (
    <div data-offre-flash-pro style={{ maxWidth: 440, margin: '0 auto', color: ENCRE }}>
      <div style={{ background: '#fff', border: '1px solid #E2DED8', borderRadius: 32, padding: '22px 20px', display: 'flex', flexDirection: 'column', gap: 12, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link href={`/pro${q}`} aria-label="Retour" style={{ flex: 'none', width: 44, height: 44, borderRadius: 22, border: `1.5px solid ${BORD}`, display: 'grid', placeItems: 'center', color: ENCRE, textDecoration: 'none', fontSize: 22, fontWeight: 800 }}>‹</Link>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, lineHeight: 1.1, flex: 1 }}>{titre}</h1>
          {vue === 'form' && !indispo && mes.length > 0 && (
            <button type="button" data-voir-mes-offres onClick={() => setVue('liste')} style={{ minHeight: 44, padding: '0 14px', borderRadius: 22, border: `1.5px solid ${ORANGE_FLASH}`, background: '#fff', color: ORANGE_FLASH, fontFamily: 'inherit', fontWeight: 800, fontSize: 13.5, cursor: 'pointer' }}>
              En cours · {mes.length}
            </button>
          )}
        </div>

        {indispo && <div data-flash-indispo style={{ fontSize: 14, color: GRIS }}>Bientôt disponible : activation en cours.</div>}

        {vue === 'form' && !indispo && <>
          <div role="radiogroup" aria-label="Type d'offre" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {TYPES_FLASH.map(x => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === type} onClick={() => setType(x.id)} style={puce(x.id === type)}>{x.label}</button>
            ))}
          </div>
          <label style={etiquette}>Produit
            <input data-produit value={produit} maxLength={60} onChange={e => setProduit(e.target.value)} placeholder="Croissants, baguettes…" style={champ} />
          </label>
          <div role="radiogroup" aria-label="Catégorie" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {CATEGORIES_FLASH.map(c => (
              <button key={c.id} type="button" role="radio" aria-checked={c.id === categorie} data-categorie={c.id} onClick={() => setCategorie(c.id)} style={puce(c.id === categorie)}>{c.label}</button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <label style={etiquette}>Quantité
              <input data-quantite type="number" inputMode="numeric" min={1} value={quantite} onChange={e => setQuantite(e.target.value)} placeholder="12" style={champ} />
            </label>
            <label style={etiquette}>Prix (facultatif)
              <input data-prix value={prix} maxLength={30} onChange={e => setPrix(e.target.value)} placeholder="-50 %" style={champ} />
            </label>
          </div>
          <div role="radiogroup" aria-label="Durée du compte à rebours" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {DUREES_FLASH.map(d => (
              <button key={d.min} type="button" role="radio" aria-checked={!surMesure && duree === d.min} data-duree={d.min} onClick={() => { setDuree(d.min); setSurMesure(false) }} style={puce(!surMesure && duree === d.min)}>{d.label}</button>
            ))}
            <button type="button" role="radio" aria-checked={surMesure} data-duree="mesure" onClick={() => setSurMesure(true)} style={puce(surMesure)}>Sur mesure</button>
          </div>
          {surMesure && (
            <label style={etiquette}>Minutes (5 à 1440)
              <input data-minutes type="number" inputMode="numeric" min={5} max={1440} value={minutes} onChange={e => setMinutes(e.target.value)} style={champ} />
            </label>
          )}
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 14, fontWeight: 700 }}>
            <input data-prevenir type="checkbox" checked={prevenir} onChange={e => setPrevenir(e.target.checked)} style={{ width: 22, height: 22, accentColor: ORANGE_FLASH }} />
            Prévenir mes clients favoris
          </label>
          <div data-prevenir-aide style={{ fontSize: 13, color: GRIS, marginTop: -6 }}>Seuls ceux qui vous ont mis en favori.</div>
          <Apercu nom={nom} produit={produit.trim()} prix={prix.trim()} fin={finApercu} restante={qte} categorie={categorie} vivant />
          {erreur && <div role="alert" style={{ fontSize: 14, fontWeight: 700, color: '#B91C1C' }}>{erreur}</div>}
          {!proId && <div style={{ fontSize: 14, color: GRIS }}>Ouvre cette page depuis ton espace pro.</div>}
          <button type="button" data-lancer onClick={lancer} disabled={!pret || envoi}
            style={{ height: 56, borderRadius: 28, border: 0, background: pret ? ORANGE_FLASH : '#F3C9AE', color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 17, cursor: pret ? 'pointer' : 'default' }}>
            {envoi ? 'Envoi…' : 'Lancer l’offre flash'}
          </button>
        </>}

        {vue === 'ligne' && derniere && (
          <div data-offre-en-ligne style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div role="status" style={{ borderRadius: 14, background: '#E3F3EC', color: '#166534', padding: '10px 12px', fontSize: 14, fontWeight: 700 }}>En ligne. Voici ce que voient vos clients.</div>
            <Apercu nom={nom} produit={derniere.produit} prix={derniere.prix} fin={derniere.fin} restante={derniere.restante} categorie={derniere.categorie} vivant />
            <button type="button" data-voir-liste onClick={() => setVue('liste')} style={{ height: 52, borderRadius: 26, border: `1.5px solid ${BORD}`, background: '#fff', color: ENCRE, fontFamily: 'inherit', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>Mes offres flash</button>
            <button type="button" data-nouvelle-offre onClick={() => setVue('form')} style={{ height: 52, borderRadius: 26, border: 0, background: ORANGE_FLASH, color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>Nouvelle offre flash</button>
          </div>
        )}

        {vue === 'liste' && (
          <div data-mes-offres style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {mes.length === 0 && <div style={{ fontSize: 14, color: GRIS }}>Aucune offre en cours.</div>}
            {mes.map(o => {
              const peutProlonger = new Date(o.fin).getTime() + 30 * 60000 <= new Date(o.debut).getTime() + 24 * 3600000
              const btn = { flex: 'none', minHeight: 44, padding: '0 12px', borderRadius: 22, border: `1.5px solid ${BORD}`, background: '#fff', color: ENCRE, fontFamily: 'inherit', fontWeight: 800, fontSize: 13, cursor: 'pointer' } as const
              return (
                <div key={o.id} data-offre-ligne style={{ background: '#F6F3EE', borderRadius: 16, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{libelleOffre(o)}</div>
                      <div style={{ fontSize: 13, color: GRIS }}>{o.categorie ? (LIBELLE_CATEGORIE[o.categorie] || o.categorie) : ''}{o.quantite ? ` · ${o.quantite_restante ?? o.quantite} restante${(o.quantite_restante ?? o.quantite) > 1 ? 's' : ''} sur ${o.quantite}` : ''}</div>
                    </div>
                    <span data-temps style={{ flex: 'none', background: ENCRE, color: '#fff', borderRadius: 16, padding: '5px 10px', fontWeight: 800, fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>{chrono(o.fin, t)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {o.quantite ? <button type="button" data-vendu disabled={(o.quantite_restante ?? o.quantite) <= 0} onClick={() => agir(() => ajusterRestante(o.id, (o.quantite_restante ?? o.quantite ?? 0) - 1))} style={btn}>Une de vendue</button> : null}
                    {peutProlonger && <button type="button" data-prolonger onClick={() => agir(() => prolongerOffre(o.id, 30))} style={btn}>Prolonger +30 min</button>}
                    <button type="button" data-arreter onClick={() => agir(() => arreterOffre(o.id))} style={btn}>Arrêter</button>
                  </div>
                </div>
              )
            })}
            <button type="button" data-nouvelle-offre onClick={() => setVue('form')} style={{ marginTop: 6, height: 56, borderRadius: 28, border: 0, background: ORANGE_FLASH, color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 17, cursor: 'pointer' }}>
              Nouvelle offre flash
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
