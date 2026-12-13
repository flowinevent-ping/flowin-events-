'use client'
/** Fiche super event : carte des stations numérotées, liste, fiche station (à pied, en voiture, Google Maps, Waze). */
import { useState } from 'react'
import SuperEventMap, { type Lieu } from '@/app/se/_components/SuperEventMap'
import { periodeLongue, aujourdhui } from '@/lib/superEventsPublic'

const BLEU = '#2746A6'
type Se = { id: string; nom: string; description?: string | null; date_d?: string | null; date_f?: string | null }
type St = Lieu & { nom: string }

function gmaps(s: St, mode: 'walking' | 'driving'): string {
  const dest = s.lat != null && s.lng != null ? `${s.lat},${s.lng}` : encodeURIComponent(s.adresse || s.nom)
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=${mode}`
}
function waze(s: St): string {
  return s.lat != null && s.lng != null ? `https://waze.com/ul?ll=${s.lat},${s.lng}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(s.adresse || s.nom)}&navigate=yes`
}

export default function FicheSuperEvent({ se, stations }: { se: Se; stations: St[] }) {
  const [sel, setSel] = useState<string | null>(null)
  const [toutes, setToutes] = useState(false)
  const station = stations.find(s => s.id === sel) || null
  const j = aujourdhui()
  const etat = se.date_d && se.date_d > j ? 'À venir' : se.date_f && se.date_f < j ? 'Terminé' : 'En cours'
  const geo = stations.filter(s => s.lat != null && s.lng != null)
  const lien = (href: string, t: string, plein?: boolean) => (
    <a href={href} target="_blank" rel="noreferrer" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 14, fontWeight: 800, fontSize: 14, textDecoration: 'none', background: plein ? BLEU : '#EFF3FE', color: plein ? '#fff' : BLEU, textAlign: 'center' }}>{t}</a>
  )
  return (
    <div data-fiche-super-event={se.id} style={{ minHeight: '100dvh', background: '#f1ede6', fontFamily: 'system-ui, sans-serif', color: '#141a26' }}>
      <div style={{ background: 'linear-gradient(135deg,#C2410C,#E05A0E)', color: '#fff', padding: '14px 16px 16px' }}>
        <div style={{ maxWidth: 540, margin: '0 auto' }}>
          <a href={station ? '#' : '/super-event'} onClick={e => { if (station) { e.preventDefault(); setSel(null) } }} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: '#fff', fontWeight: 800, textDecoration: 'none', fontSize: 14 }}>Retour</a>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: .8, textTransform: 'uppercase', opacity: .9 }}>{etat}</div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: '2px 0' }}>{se.nom}</h1>
          <div style={{ fontSize: 14, opacity: .95 }}>{periodeLongue(se.date_d, se.date_f)}{stations.length ? ' · ' + stations.length + ' station' + (stations.length > 1 ? 's' : '') : ''}</div>
        </div>
      </div>
      <div style={{ maxWidth: 540, margin: '0 auto', padding: '12px 16px 28px' }}>
        {!station && (<>
          {geo.length > 0 && <div style={{ borderRadius: 16, overflow: 'hidden', height: 240 }}><SuperEventMap lieux={geo} mode="vitrine" height={240} showPosition onSelect={setSel} /></div>}
          {!stations.length && <p style={{ color: '#5a6071' }}>Les stations seront annoncées bientôt.</p>}
          {(toutes ? stations : stations.slice(0, 10)).map((s, i) => (
            <button key={s.id} data-station={s.id} onClick={() => setSel(s.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 60, marginTop: 8, padding: '10px 14px', background: '#fff', border: 'none', borderRadius: 16, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: 'inherit', boxShadow: '0 2px 8px rgba(20,26,38,.06)' }}>
              <span style={{ width: 32, height: 32, borderRadius: 16, background: BLEU, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 15.5, fontWeight: 800 }}>{s.nom}</span>
                {s.adresse && <span style={{ display: 'block', fontSize: 12.5, color: '#5a6071' }}>{s.adresse}</span>}
              </span>
            </button>
          ))}
          {!toutes && stations.length > 10 && <button data-voir-tout onClick={() => setToutes(true)} style={{ display: 'block', width: '100%', minHeight: 48, marginTop: 10, borderRadius: 14, border: 'none', background: '#EFF3FE', color: BLEU, fontWeight: 800, fontSize: 14.5, cursor: 'pointer', fontFamily: 'inherit' }}>Voir tout ({stations.length})</button>}
        </>)}
        {station && (
          <div data-fiche-station={station.id}>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{station.nom}</h2>
            {station.adresse && <div style={{ fontSize: 14, color: '#5a6071' }}>{station.adresse}</div>}
            {station.horaires && <div style={{ fontSize: 14, color: '#5a6071', marginTop: 2 }}>{station.horaires}</div>}
            {station.gain_immediat && <div style={{ marginTop: 10, padding: '10px 12px', background: '#FFF1E8', borderRadius: 12, fontSize: 14, fontWeight: 800, color: '#9A3412' }}>{station.gain_immediat}</div>}
            <div style={{ fontSize: 13, fontWeight: 800, color: '#5a6071', textTransform: 'uppercase', letterSpacing: .6, margin: '16px 0 8px' }}>Comment s&apos;y rendre</div>
            <div style={{ display: 'flex', gap: 8 }}>{lien(gmaps(station, 'walking'), 'À pied')}{lien(gmaps(station, 'driving'), 'En voiture')}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>{lien(gmaps(station, 'driving'), 'Google Maps')}{lien(waze(station), 'Waze')}</div>
            <a href={`/se/${encodeURIComponent(se.id)}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 52, marginTop: 14, borderRadius: 26, background: 'linear-gradient(135deg,#B5471E,#D2631F)', color: '#fff', fontWeight: 800, fontSize: 16, textDecoration: 'none' }}>Y aller et jouer</a>
          </div>
        )}
      </div>
    </div>
  )
}
