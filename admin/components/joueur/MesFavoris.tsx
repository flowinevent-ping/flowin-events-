'use client'

/**
 * « Mes commerces préférés » (13/12/2026) : composant isolé affiché dans /moi.
 * Offre flash en cours en premier, avec produit et compte à rebours ; un toucher ouvre la fiche du commerce.
 * Rien ne s'affiche tant qu'aucun commerce n'est en favori (le cœur est sur la fiche commerce).
 */
import { useEffect, useState } from 'react'
import { listerFavoris, type Favori } from '@/lib/favoris'
import { ORANGE_FLASH, chrono } from '@/lib/offresFlash'

export default function MesFavoris() {
  const [l, setL] = useState<Favori[]>([])
  const [t, setT] = useState(() => Date.now())
  useEffect(() => {
    let vivant = true
    listerFavoris().then(r => { if (vivant) setL(r) })
    const i = window.setInterval(() => setT(Date.now()), 1000)
    return () => { vivant = false; window.clearInterval(i) }
  }, [])
  if (!l.length) return null
  return (
    <section data-mes-favoris aria-label="Mes commerces préférés" style={{ margin: '0 0 12px' }}>
      <div style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>Mes commerces préférés</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {l.slice(0, 4).map(f => {
          const live = !!f.flash_id && !!f.flash_fin && new Date(f.flash_fin).getTime() > t
          return (
            <a key={f.cle} href={`/commerce/${f.cle}`} data-favori={f.cle} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, padding: '10px 12px', borderRadius: 14, background: '#fff', textDecoration: 'none', color: 'inherit', border: live ? `2px solid ${ORANGE_FLASH}` : '1px solid #E2DED8', boxSizing: 'border-box' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.nom}</span>
                <span style={{ display: 'block', fontSize: 12.5, color: live ? '#C2410C' : '#5a6071', fontWeight: live ? 800 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{live ? `Flash : ${f.flash_texte}` : (f.adresse || 'Pas d’offre en ce moment')}</span>
              </span>
              {live && f.flash_fin && <span data-favori-chrono style={{ flex: 'none', background: '#1B3A5C', color: '#fff', borderRadius: 14, padding: '5px 10px', fontWeight: 800, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>{chrono(f.flash_fin, t)}</span>}
            </a>
          )
        })}
        {l.length > 4 && <div style={{ fontSize: 12.5, color: '#5a6071' }}>et {l.length - 4} autre{l.length - 4 > 1 ? 's' : ''}</div>}
      </div>
    </section>
  )
}
