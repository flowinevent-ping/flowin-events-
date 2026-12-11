'use client'

/**
 * Camembert (donut) en SVG pur, sans dependance.
 * Romain a explicitement refuse les barres horizontales pour les repartitions.
 */
export interface PartCamembert { valeur: string; n: number; id?: string }

const PALETTE = ['#3B5CC4', '#C2410C', '#F5A100', '#1D9E75', '#0E7490', '#94A3B8', '#2B47A8', '#FB923C']  // sans violet (décision Romain)

export function Camembert({
  titre, parts, total, unite = '', onSlice, palette = PALETTE,
}: { titre: string; parts: PartCamembert[]; total?: number; unite?: string; onSlice?: (id: string) => void
  /** Espace pro (10/11) : palette sans violet (bleu animation, orange super event). */
  palette?: string[] }) {
  const somme = total ?? parts.reduce((s, p) => s + p.n, 0)
  if (!somme) return null

  const R = 78, EP = 32, C = 2 * Math.PI * R
  let offset = 0
  const arcs = parts.map((p, i) => {
    const long = (C * p.n) / somme
    const el = (
      <circle key={p.valeur} cx="100" cy="100" r={R} fill="none"
        stroke={palette[i % palette.length]} strokeWidth={EP}
        strokeDasharray={`${long.toFixed(1)} ${(C - long).toFixed(1)}`}
        strokeDashoffset={-offset} transform="rotate(-90 100 100)" />
    )
    offset += long
    return el
  })

  return (
    <div style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 16, padding: 20 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 14 }}>{titre}</div>
      <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
        <svg width="180" height="180" viewBox="0 0 200 200" style={{ flex: 'none' }}>
          {arcs}
          <circle cx="100" cy="100" r={R - EP / 2} fill="var(--sa-card)" />
          <text x="100" y="97" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--sa-text)">{somme}</text>
          <text x="100" y="118" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--sa-muted)">{unite}</text>
        </svg>
        <div style={{ flex: 1, minWidth: 180, maxWidth: '100%' }}>
          {parts.map((p, i) => {
            const clic = p.id && onSlice ? () => onSlice(p.id!) : undefined
            return (
              <div key={p.valeur}
                onClick={clic}
                title={clic ? 'Voir le détail de cette station' : undefined}
                style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '6px 0', borderBottom: i < parts.length - 1 ? '1px solid var(--sa-border)' : 'none', cursor: clic ? 'pointer' : 'default' }}>
                <span style={{ width: 11, height: 11, borderRadius: 3, background: palette[i % palette.length], flex: 'none' }} />
                <span style={{ flex: 1, fontSize: 14, fontWeight: 700, overflowWrap: 'anywhere' }}>{p.valeur}</span>
                <span style={{ fontSize: 13, color: 'var(--sa-muted)' }}>{p.n}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: '#3B5CC4', width: 46, textAlign: 'right' }}>
                  {Math.round((p.n / somme) * 1000) / 10} %
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
