'use client'
import { useEffect, useState } from 'react'

/* Vidéos de présentation montrées aux pros (Romain, 09/12). Fichiers provisoires (brouillons v10, avec son) :
   à remplacer par les tutos définitifs fabriqués par la conversation Design / vidéo (kit/A-FAIRE.md). */
export const VIDEOS_PRESENTATION = {
  flowin: { src: '/videos/v10/a-com.mp4', poster: '/videos/v10/a-com.jpg', titre: 'Flowin en 45 secondes' },
  superEvent: { src: '/videos/v10/se-part.mp4', poster: '/videos/v10/se-part.jpg', titre: 'Le Super Event en 40 secondes' },
} as const

/** Petit bouton « Voir la vidéo » : ouvre la vidéo en plein écran (format vertical), fermeture par la croix ou Échap. */
export default function BoutonVideo({ video, libelle }: { video: keyof typeof VIDEOS_PRESENTATION; libelle?: string }) {
  const [ouvert, setOuvert] = useState(false)
  const v = VIDEOS_PRESENTATION[video]
  useEffect(() => {
    if (!ouvert) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [ouvert])
  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} data-bouton-video={video}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '8px 16px 8px 10px', borderRadius: 999, border: '1.5px solid #C9D3EE', background: '#fff', color: '#2B47A8', fontWeight: 800, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
        <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: '50%', background: '#3B5CC4', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z" /></svg>
        </span>
        {libelle ?? v.titre}
      </button>
      {ouvert && (
        <div role="dialog" aria-modal="true" aria-label={v.titre} onClick={() => setOuvert(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(11,18,32,.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'relative', width: 'min(100%, 420px)', maxHeight: '100%' }}>
            <video src={v.src} poster={v.poster} controls autoPlay playsInline
              style={{ width: '100%', maxHeight: 'calc(100dvh - 32px)', borderRadius: 16, background: '#000', display: 'block' }} />
            <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer la vidéo"
              style={{ position: 'absolute', top: 8, right: 8, width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,.92)', color: '#1B3A5C', fontSize: 22, fontWeight: 800, cursor: 'pointer' }}>×</button>
          </div>
        </div>
      )}
    </>
  )
}
