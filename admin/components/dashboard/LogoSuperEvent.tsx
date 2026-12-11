'use client'

/**
 * Logo d un super event dans un cartouche blanc : logo_url, sinon theme.hero_logo,
 * sinon l etoile generique orange (aussi quand l image ne se charge pas).
 */
import { useEffect, useState } from 'react'
import { logoSuperEvent } from '@/lib/nds'
import { ACCENT_SUPER } from '@/lib/charte'
import { Ico } from '@/lib/proicons'

export default function LogoSuperEvent({ se, taille = 26, bord }: {
  se: { logo_url?: string | null; theme?: unknown; nom?: string | null } | null | undefined
  taille?: number
  /** Liseré clair, pour un cartouche posé sur le bandeau orange. */
  bord?: boolean
}) {
  const src = logoSuperEvent(se)
  const [casse, setCasse] = useState(false)
  useEffect(() => { setCasse(false) }, [src])
  const image = !!src && !casse
  return (
    <span data-logo-se={image ? 'image' : 'etoile'} style={{
      flexShrink: 0, height: taille, minWidth: taille, maxWidth: taille * 2.4, boxSizing: 'border-box',
      borderRadius: Math.round(taille / 3.5), background: bord || image ? '#fff' : `${ACCENT_SUPER}20`, color: ACCENT_SUPER,
      border: bord ? '3px solid #E9B993' : image ? '1px solid var(--sa-border)' : 'none',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: image ? '2px 5px' : 0, overflow: 'hidden',
    }}>
      {image
        ? <img src={src as string} alt={se?.nom ?? 'Super event'} onError={() => setCasse(true)} style={{ display: 'block', height: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain' }} />
        : <Ico k="star" size={Math.round(taille * 0.55)} />}
    </span>
  )
}
