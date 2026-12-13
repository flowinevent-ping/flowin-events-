'use client'

/**
 * FICHE COMMERCE du participant (maquette « Offres flash, version complète », 13/12/2026).
 * Un écran, sans défilement : nom, offre flash en direct avec compte à rebours hh:mm:ss, quantité restante,
 * « J'y vais » (Google Maps / Waze), jeu du moment, cœur pour rester en contact.
 * Cœur sans identité : on propose de jouer une fois (le jeu crée le profil). Démo (?demo=1) : aucune écriture.
 * ?alerte=1 (clic sur la notification) : écran animé « Offre flash en direct », cercle orange, « Voir l'offre ».
 */
import { useEffect, useState } from 'react'
import { ORANGE_FLASH, chrono, libelleOffre, chargerCommerce, LIBELLE_CATEGORIE, type FicheCommercePublic, type OffreFiche } from '@/lib/offresFlash'
import { estFavori, basculerFavori, joueurId } from '@/lib/favoris'
import { itineraires } from '@/components/carte/maplibre'

const ENCRE = '#1B3A5C'
const GRIS = '#52647A'
const BORD = '#D7D2CA'

function Coeur({ plein }: { plein: boolean }) {
  return <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden fill={plein ? ORANGE_FLASH : 'none'} stroke={plein ? ORANGE_FLASH : ENCRE} strokeWidth="2" strokeLinejoin="round"><path d="M12 21s-7.5-4.6-9.4-9.2C1.2 8.4 3.3 5 6.7 5c2 0 3.5 1.1 5.3 3 1.8-1.9 3.3-3 5.3-3 3.4 0 5.5 3.4 4.1 6.8C19.5 16.4 12 21 12 21z" /></svg>
}

/** Cercle de compte à rebours (écran d'alerte). */
function Cercle({ o, t }: { o: OffreFiche; t: number }) {
  const total = Math.max(1, new Date(o.fin).getTime() - new Date(o.debut).getTime())
  const reste = Math.max(0, new Date(o.fin).getTime() - t)
  const R = 92, C = 2 * Math.PI * R
  return (
    <div style={{ position: 'relative', width: 220, height: 220 }}>
      <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden>
        <circle cx="110" cy="110" r={R} fill="none" stroke="#FED7AA" strokeWidth="14" />
        <circle cx="110" cy="110" r={R} fill="none" stroke={ORANGE_FLASH} strokeWidth="14" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - reste / total)} transform="rotate(-90 110 110)" />
      </svg>
      <div data-alerte-chrono style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 32, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: ENCRE }}>{chrono(o.fin, t)}</div>
    </div>
  )
}

export default function FicheCommerce({ cle }: { cle: string }) {
  const [c, setC] = useState<FicheCommercePublic | null | undefined>(undefined)
  const [t, setT] = useState(() => Date.now())
  const [fav, setFav] = useState(false)
  const [msg, setMsg] = useState('')
  const [alerte, setAlerte] = useState(false)

  useEffect(() => {
    let vivant = true
    try { setAlerte(new URLSearchParams(location.search).get('alerte') === '1') } catch { /* */ }
    const charger = () => chargerCommerce(cle).then(r => { if (vivant) setC(r) })
    charger()
    estFavori(cle).then(v => { if (vivant) setFav(v) })
    const i = window.setInterval(() => setT(Date.now()), 1000)
    const r = window.setInterval(charger, 60000)
    return () => { vivant = false; window.clearInterval(i); window.clearInterval(r) }
  }, [cle])

  async function coeur() {
    setMsg('')
    if (!joueurId()) { setMsg('Joue une fois pour garder tes commerces préférés.'); return }
    const r = await basculerFavori(cle, fav)
    if (r === null) { setMsg('Non enregistré. Réessaie.'); return }
    setFav(r)
    if (r) setMsg('Tu seras prévenu de ses offres flash.')
  }

  const page: React.CSSProperties = { minHeight: '100dvh', background: '#F6F3EE', fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif', color: ENCRE, display: 'flex', justifyContent: 'center' }

  if (c === undefined) return <main style={page}><div style={{ padding: 24, color: GRIS }}>Chargement…</div></main>
  if (c === null) return <main style={page}><div style={{ padding: 24 }}><p style={{ fontWeight: 800, fontSize: 18 }}>Commerce introuvable</p><a href="/carte-commerces" style={{ color: ORANGE_FLASH, fontWeight: 800 }}>Retour à la carte</a></div></main>

  const offres = c.offres.filter(o => new Date(o.fin).getTime() > t)
  const o1 = offres[0]
  const iti = c.lat != null && c.lng != null ? itineraires(c.lat, c.lng) : []

  if (alerte && o1) {
    return (
      <main data-ecran-alerte style={{ ...page, alignItems: 'center', background: '#FFF4EC' }}>
        <style>{`@keyframes flpulse{0%{transform:scale(1)}50%{transform:scale(1.04)}100%{transform:scale(1)}}@media (prefers-reduced-motion:reduce){.flpulse{animation:none!important}}`}</style>
        <div style={{ maxWidth: 420, width: '100%', padding: '24px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center', boxSizing: 'border-box' }}>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: '#C2410C' }}>Offre flash en direct</div>
          <div className="flpulse" style={{ animation: 'flpulse 1.6s ease-in-out infinite' }}><Cercle o={o1} t={t} /></div>
          <div style={{ fontSize: 14, color: GRIS }}>{c.nom}</div>
          <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15 }}>{libelleOffre(o1)}</div>
          <button type="button" data-voir-offre onClick={() => setAlerte(false)} style={{ height: 56, width: '100%', borderRadius: 28, border: 0, background: ORANGE_FLASH, color: '#fff', fontFamily: 'inherit', fontWeight: 800, fontSize: 17, cursor: 'pointer' }}>Voir l’offre</button>
        </div>
      </main>
    )
  }

  const btn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 24, fontWeight: 800, fontSize: 15, textDecoration: 'none', boxSizing: 'border-box', padding: '0 14px' } as const

  return (
    <main data-fiche-commerce style={page}>
      <div style={{ maxWidth: 440, width: '100%', padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <a href="/carte-commerces" aria-label="Retour à la carte" style={{ flex: 'none', width: 44, height: 44, borderRadius: 22, border: `1.5px solid ${BORD}`, display: 'grid', placeItems: 'center', color: ENCRE, textDecoration: 'none', fontSize: 22, fontWeight: 800, background: '#fff' }}>‹</a>
          {c.logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={c.logo} alt="" style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'cover', flex: 'none' }} />
            : null}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 data-nom style={{ margin: 0, fontSize: 22, fontWeight: 800, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nom}</h1>
            <div style={{ fontSize: 13, color: GRIS, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[c.categorie ? (LIBELLE_CATEGORIE[c.categorie] || c.categorie) : '', c.adresse].filter(Boolean).join(' · ')}</div>
          </div>
          <button type="button" data-coeur aria-pressed={fav} aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={coeur}
            style={{ flex: 'none', width: 48, height: 48, borderRadius: 24, border: `1.5px solid ${fav ? ORANGE_FLASH : BORD}`, background: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Coeur plein={fav} /></button>
        </div>
        {msg && <div role="status" data-msg-coeur style={{ fontSize: 13.5, fontWeight: 700, color: ENCRE, background: '#fff', borderRadius: 12, padding: '8px 12px' }}>{msg}{!joueurId() && c.lien_jeu ? <> <a href={c.lien_jeu} style={{ color: ORANGE_FLASH, fontWeight: 800 }}>Jouer</a></> : null}</div>}

        {offres.length === 0 && <div style={{ background: '#fff', borderRadius: 18, padding: '14px 16px', fontSize: 14, color: GRIS }}>Pas d’offre flash en ce moment.{fav ? ' Tu seras prévenu de la prochaine.' : ''}</div>}
        {offres.slice(0, 2).map(o => (
          <div key={o.id} data-offre-flash-fiche style={{ borderRadius: 20, background: '#fff', border: `2px solid ${ORANGE_FLASH}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8, boxShadow: `0 6px 22px ${ORANGE_FLASH}33` }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: '#C2410C' }}>Offre flash en direct</div>
            <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15 }}>{libelleOffre(o)}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span data-chrono style={{ background: ENCRE, color: '#fff', borderRadius: 18, padding: '7px 14px', fontWeight: 800, fontSize: 20, fontVariantNumeric: 'tabular-nums' }}>{chrono(o.fin, t)}</span>
              {o.quantite != null && o.restante != null && <span data-restantes style={{ background: '#F6F3EE', borderRadius: 18, padding: '7px 12px', fontWeight: 700, fontSize: 14 }}>{o.restante} restante{o.restante > 1 ? 's' : ''} sur {o.quantite}</span>}
            </div>
          </div>
        ))}

        {c.lot && <div style={{ background: '#fff', borderRadius: 14, padding: '10px 14px', fontSize: 14, fontWeight: 700 }}>Lot du moment : {c.lot}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
          {iti.length > 0 && (
            <div style={{ display: 'flex', gap: 8 }}>
              <a href={iti[0].url} data-j-y-vais target={iti[0].cle === 'plans' ? undefined : '_blank'} rel="noopener noreferrer" style={{ ...btn, flex: 2, background: ORANGE_FLASH, color: '#fff', height: 54, borderRadius: 27, fontSize: 16 }}>J’y vais · Itinéraire</a>
              {iti[1] && <a href={iti[1].url} data-iti-2 target="_blank" rel="noopener noreferrer" style={{ ...btn, flex: 1, background: '#fff', color: ENCRE, border: `1.5px solid ${BORD}` }}>{iti[1].libelle}</a>}
            </div>
          )}
          {c.lien_jeu && <a href={c.lien_jeu} data-jouer style={{ ...btn, background: ENCRE, color: '#fff', height: 52, borderRadius: 26 }}>Jouer ici</a>}
        </div>
      </div>
    </main>
  )
}
