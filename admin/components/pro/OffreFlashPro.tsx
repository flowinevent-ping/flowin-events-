'use client'

/**
 * NOUVELLE OFFRE FLASH (maquette « Offres flash » validée par Romain le 09/12/2026).
 * Un écran : type (Invendus, Dernière pièce, Les premiers), texte, de / à, limite facultative, aperçu,
 * « Lancer l'offre flash ». L'offre part « À valider » : Flowin la met en ligne (dashboard, Offres flash).
 * Sous le bouton : les offres en cours du commerce, avec leur état et « Arrêter ».
 * Table : sql/2026-12-09-offres-flash.sql. Démo (?demo=1) : rien n'est enregistré.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { estDemo } from '@/lib/demo'
import {
  TYPES_FLASH, ORANGE_FLASH, heure, horaire, plage, tempsRestant, enCours, libelleLimite,
  listerMesOffres, lancerOffre, arreterOffre, type OffreFlash, type TypeFlash,
} from '@/lib/offresFlash'

const ENCRE = '#1B3A5C'
const GRIS = '#52647A'
const BORD = '#D7D2CA'

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
function departParDefaut() {
  const d = new Date(); d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15)
  const f = new Date(d.getTime() + 2 * 3600000)
  return { de: hhmm(d), a: hhmm(f) }
}

const champ = { height: 48, borderRadius: 12, border: `1.5px solid ${BORD}`, padding: '0 12px', fontSize: 15, fontWeight: 600, fontFamily: 'inherit', color: ENCRE, background: '#fff', width: '100%', boxSizing: 'border-box' } as const
const etiquette = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 700, color: ENCRE } as const

export default function OffreFlashPro({ proId }: { proId: string }) {
  const [type, setType] = useState<TypeFlash>('invendus')
  const [texte, setTexte] = useState('')
  const [{ de, a }, setPlage] = useState(departParDefaut)
  const [limite, setLimite] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [lancee, setLancee] = useState(false)
  const [vue, setVue] = useState<'form' | 'liste'>('form')
  const [mes, setMes] = useState<OffreFlash[]>([])
  const [indispo, setIndispo] = useState(false)

  const q = proId ? `?pro=${encodeURIComponent(proId)}` : ''

  async function recharger() {
    if (!proId || estDemo()) return
    const r = await listerMesOffres(proId)
    setMes(r.liste.filter(o => enCours(o))); setIndispo(r.indisponible)
  }
  useEffect(() => { recharger() }, [proId]) // eslint-disable-line react-hooks/exhaustive-deps

  const p = plage(de, a)
  const n = parseInt(limite, 10)
  const lim = Number.isFinite(n) && n > 0 ? n : null
  const pret = texte.trim().length >= 3 && !!p && p.fin.getTime() > Date.now() && !!proId

  async function lancer() {
    if (!p || !pret) return
    setEnvoi(true); setErreur('')
    if (estDemo()) { setLancee(true); setEnvoi(false); setVue('liste'); return }
    const r = await lancerOffre({ pro_id: proId, type, texte, debut: p.debut, fin: p.fin, limite: lim })
    setEnvoi(false)
    if (!r.ok) { setErreur(r.erreur || 'Offre non enregistrée.'); return }
    setLancee(true); setTexte(''); setLimite(''); setPlage(departParDefaut()); setVue('liste')
    recharger()
  }

  async function arreter(id: string) {
    if (estDemo()) return
    if (await arreterOffre(id)) recharger()
  }

  return (
    <div data-offre-flash-pro style={{ maxWidth: 440, margin: '0 auto', color: ENCRE }}>
      <div style={{ background: '#fff', border: '1px solid #E2DED8', borderRadius: 40, padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 'min(780px, calc(100dvh - 150px))', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link href={`/pro${q}`} aria-label="Retour" style={{ flex: 'none', width: 44, height: 44, borderRadius: 22, border: `1.5px solid ${BORD}`, display: 'grid', placeItems: 'center', color: ENCRE, textDecoration: 'none', fontSize: 22, fontWeight: 800 }}>‹</Link>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.1, flex: 1 }}>{vue === 'liste' ? <>Mes<br />offres flash</> : <>Nouvelle<br />offre flash</>}</h1>
        </div>
        {vue === 'form' && !indispo && mes.length > 0 && (
          <button type="button" data-voir-mes-offres onClick={() => setVue('liste')} style={{ alignSelf: 'flex-start', minHeight: 40, padding: '0 14px', borderRadius: 20, border: `1.5px solid ${BORD}`, background: '#fff', color: ENCRE, fontFamily: 'inherit', fontWeight: 800, fontSize: 13.5, cursor: 'pointer' }}>
            En cours · {mes.length}
          </button>
        )}

        {lancee && (
          <div role="status" data-offre-lancee style={{ borderRadius: 14, background: '#E3F3EC', color: '#166534', padding: '10px 12px', fontSize: 14, fontWeight: 700 }}>
            Offre envoyée. Flowin la met en ligne après vérification.
          </div>
        )}

        {vue === 'form' && <>
        <div role="radiogroup" aria-label="Type d'offre" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TYPES_FLASH.map(t => {
            const on = t.id === type
            return (
              <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => setType(t.id)}
                style={{ height: 40, padding: '0 14px', borderRadius: 20, fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, cursor: 'pointer',
                  background: on ? ENCRE : '#fff', color: on ? '#fff' : ENCRE, border: on ? `1.5px solid ${ENCRE}` : `1.5px solid ${BORD}` }}>{t.label}</button>
            )
          })}
        </div>

        <label style={etiquette}>Ton offre
          <input data-texte value={texte} maxLength={120} onChange={e => setTexte(e.target.value)} placeholder="Viennoiseries -50 % sur les invendus" style={champ} />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <label style={etiquette}>De<input data-de type="time" value={de} onChange={e => setPlage({ de: e.target.value, a })} style={champ} /></label>
          <label style={etiquette}>À<input data-a type="time" value={a} onChange={e => setPlage({ de, a: e.target.value })} style={champ} /></label>
        </div>
        <label style={etiquette}>Limite (facultatif)
          <input data-limite type="number" inputMode="numeric" min={1} value={limite} onChange={e => setLimite(e.target.value)} placeholder="15" style={champ} />
        </label>

        <div data-apercu style={{ borderRadius: 16, background: '#FFF4EC', border: `1.5px dashed ${ORANGE_FLASH}`, padding: '12px 14px', fontSize: 14, lineHeight: 1.4 }}>
          <b>Aperçu</b> · Visible sur la carte Flowin et dans ton animation{p ? `, de ${heure(p.debut)} à ${heure(p.fin)}` : ''}.{lim ? ` ${libelleLimite(lim)}.` : ''}
        </div>

        {erreur && <div role="alert" style={{ fontSize: 14, fontWeight: 700, color: '#B91C1C' }}>{erreur}</div>}
        {!proId && <div style={{ fontSize: 14, color: GRIS }}>Ouvre cette page depuis ton espace pro.</div>}

        <div style={{ flex: 1 }} />
        <button type="button" data-lancer onClick={lancer} disabled={!pret || envoi}
          style={{ height: 56, borderRadius: 28, border: 0, background: pret ? ORANGE_FLASH : '#F3C9AE', color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 17, cursor: pret ? 'pointer' : 'default' }}>
          {envoi ? 'Envoi…' : 'Lancer l’offre flash'}
        </button>
        </>}

      {vue === 'liste' && (
        <div data-mes-offres style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {mes.length === 0 && <div style={{ fontSize: 14, color: GRIS }}>Aucune offre en cours.</div>}
          {mes.map(o => (
            <div key={o.id} style={{ background: '#F6F3EE', borderRadius: 16, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{o.texte}</div>
                <div style={{ fontSize: 13, color: GRIS }}>{horaire(o.debut, o.fin)} · {tempsRestant(o.debut, o.fin)}</div>
              </div>
              <span style={{ flex: 'none', fontSize: 12.5, fontWeight: 800, borderRadius: 99, padding: '3px 10px', background: o.statut === 'en_ligne' ? '#E3F3EC' : '#EEF1F5', color: o.statut === 'en_ligne' ? '#166534' : GRIS }}>
                {o.statut === 'en_ligne' ? 'En ligne' : 'À valider'}
              </span>
              <button type="button" onClick={() => arreter(o.id)} style={{ flex: 'none', minHeight: 44, padding: '0 12px', borderRadius: 22, border: `1.5px solid ${BORD}`, background: '#fff', color: ENCRE, fontFamily: 'inherit', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>Arrêter</button>
            </div>
          ))}
          <button type="button" data-nouvelle-offre onClick={() => { setVue('form'); setLancee(false) }}
            style={{ marginTop: 6, height: 56, borderRadius: 28, border: 0, background: ORANGE_FLASH, color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 17, cursor: 'pointer' }}>
            Nouvelle offre flash
          </button>
        </div>
      )}
      </div>
    </div>
  )
}
