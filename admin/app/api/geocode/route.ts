import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * GEOCODAGE COTE SERVEUR (13/12) : le geocodage par le navigateur est intermittent (Nominatim rend parfois vide).
 * Nominatim (OpenStreetMap) : 1 requete par seconde maximum, User-Agent generique obligatoire.
 * Cache memoire simple (par instance) ; file d'attente pour ne jamais depasser 1 req/s.
 * Jamais de coordonnee inventee : sans resultat, { ok: false }.
 */
const cache = new Map<string, { lat: number; lng: number } | null>()
let derniere = 0
let file: Promise<unknown> = Promise.resolve()

async function interroger(q: string): Promise<{ lat: number; lng: number } | null> {
  const attente = Math.max(0, derniere + 1100 - Date.now())
  if (attente) await new Promise(r => setTimeout(r, attente))
  derniere = Date.now()
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 6000)
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': 'flowin-events', Accept: 'application/json' }, signal: ctrl.signal, cache: 'no-store',
    })
    if (!res.ok) return null
    const rows = (await res.json()) as Array<{ lat: string; lon: string }>
    if (!Array.isArray(rows) || !rows.length) return null
    const lat = parseFloat(rows[0].lat), lng = parseFloat(rows[0].lon)
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
  } catch { return null } finally { clearTimeout(t) }
}

export async function GET(req: NextRequest) {
  const g = (k: string) => (req.nextUrl.searchParams.get(k) ?? '').trim().slice(0, 160)
  const q = [g('adresse'), g('cp'), g('ville'), 'France'].filter(Boolean).join(', ')
  if (q === 'France') return NextResponse.json({ ok: false }, { status: 400 })
  if (cache.has(q)) { const c = cache.get(q); if (c) return NextResponse.json({ ok: true, ...c, cache: true }) }
  const r = await (file = file.then(() => interroger(q), () => interroger(q))) as { lat: number; lng: number } | null
  if (r) { cache.set(q, r); if (cache.size > 500) cache.clear() }
  return r ? NextResponse.json({ ok: true, ...r }) : NextResponse.json({ ok: false })
}
