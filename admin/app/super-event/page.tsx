'use client'
/** Découvre le super event : liste des super events en cours et à venir, filtrée par ville (planche C, 13/12/2026). */
import { useEffect, useState } from 'react'
import { chargerSuperEventsPublics, periodeLongue, type SuperEventListe } from '@/lib/superEventsPublic'

const BLEU = '#2746A6'

export default function SuperEventsPage() {
  const [liste, setListe] = useState<SuperEventListe[] | null>(null)
  const [ville, setVille] = useState('')
  useEffect(() => { chargerSuperEventsPublics().then(setListe).catch(() => setListe([])) }, [])
  const villes = Array.from(new Set((liste ?? []).map(s => s.ville).filter(Boolean))) as string[]
  const vue = (liste ?? []).filter(s => !ville || s.ville === ville)
  const cours = vue.filter(s => s.etat === 'en_cours'), venir = vue.filter(s => s.etat === 'a_venir')
  const bloc = (titre: string, l: SuperEventListe[]) => l.length > 0 && (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: '#5a6071', textTransform: 'uppercase', letterSpacing: .6 }}>{titre}</div>
      {l.map(s => (
        <a key={s.id} href={`/super-event/${encodeURIComponent(s.id)}`} data-super-event={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, marginTop: 8, padding: '12px 14px', background: '#fff', borderRadius: 16, textDecoration: 'none', color: 'inherit', boxShadow: '0 2px 8px rgba(20,26,38,.06)' }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 16, fontWeight: 800 }}>{s.nom}</span>
            <span style={{ display: 'block', fontSize: 13, color: '#5a6071' }}>{[s.ville, periodeLongue(s.date_d, s.date_f), s.nb ? s.nb + ' station' + (s.nb > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')}</span>
          </span>
          <span style={{ color: BLEU, fontWeight: 800, fontSize: 14 }}>Voir</span>
        </a>
      ))}
    </div>
  )
  return (
    <div style={{ minHeight: '100dvh', background: '#f1ede6', fontFamily: 'system-ui, sans-serif', color: '#141a26', padding: '18px 16px 28px' }}>
      <div style={{ maxWidth: 540, margin: '0 auto' }}>
        <a href="/moi" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: BLEU, fontWeight: 800, textDecoration: 'none', fontSize: 14 }}>Retour</a>
        <h1 style={{ fontSize: 26, fontWeight: 800, margin: '2px 0 4px' }}>Découvre le super event</h1>
        <p style={{ fontSize: 14, color: '#5a6071', margin: 0 }}>Choisis ta ville, puis ton super event.</p>
        {villes.length > 1 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {['', ...villes].map(v => (
              <button key={v || 'toutes'} onClick={() => setVille(v)} style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, border: 'none', fontWeight: 800, fontSize: 14, cursor: 'pointer', background: ville === v ? BLEU : '#fff', color: ville === v ? '#fff' : BLEU }}>{v || 'Toutes'}</button>
            ))}
          </div>
        )}
        {liste === null && <p style={{ marginTop: 18, color: '#5a6071' }}>Chargement…</p>}
        {liste !== null && !vue.length && <p style={{ marginTop: 18, color: '#5a6071' }}>Aucun super event en cours ou à venir pour le moment.</p>}
        {bloc('En cours', cours)}
        {bloc('À venir', venir)}
      </div>
    </div>
  )
}
