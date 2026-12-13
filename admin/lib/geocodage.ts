/**
 * Geocodage d'une adresse en latitude/longitude, via Nominatim (OpenStreetMap,
 * gratuit, sans cle). Volume vise : quelques demandes de rattachement par
 * semaine, largement sous la limite d'usage raisonnable du service.
 *
 * Ne bloque jamais l'appelant : renvoie null si l'adresse est vide, si le
 * service ne repond pas ou si aucun resultat n'est trouve — a l'appelant de
 * decider quoi faire (laisser sans GPS, avertir, etc.), jamais de coordonnee
 * inventee ici.
 */
export async function geocoderAdresse(adresse: string | null, codePostal: string | null, ville: string | null): Promise<{ lat: number; lng: number } | null> {
  const q = [adresse, codePostal, ville, 'France'].filter(v => v && v.trim()).join(', ')
  if (!q.trim()) return null
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=${encodeURIComponent(q)}`
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } })
    if (!res.ok) return null
    const rows = (await res.json()) as Array<{ lat: string; lon: string }>
    if (!rows.length) return null
    const lat = parseFloat(rows[0].lat)
    const lng = parseFloat(rows[0].lon)
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
  } catch {
    return null
  }
}

const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** Geocodage serveur (/api/geocode : cache, 1 req/s, User-Agent generique). */
async function geocoderServeur(adresse: string | null, codePostal: string | null, ville: string | null): Promise<{ lat: number; lng: number } | null> {
  try {
    const u = `/api/geocode?adresse=${encodeURIComponent(adresse || '')}&cp=${encodeURIComponent(codePostal || '')}&ville=${encodeURIComponent(ville || '')}`
    const res = await fetch(u)
    if (!res.ok) return null
    const j = (await res.json()) as { ok?: boolean; lat?: number; lng?: number }
    return j.ok && typeof j.lat === 'number' && typeof j.lng === 'number' ? { lat: j.lat, lng: j.lng } : null
  } catch { return null }
}

/** 13/12 : navigateur (3 essais espaces), puis serveur (2 essais). Null seulement si tout echoue. */
export async function geocoderAvecReprise(adresse: string | null, codePostal: string | null, ville: string | null): Promise<{ lat: number; lng: number } | null> {
  for (let i = 0; i < 3; i++) {
    const g = await geocoderAdresse(adresse, codePostal, ville)
    if (g) return g
    await pause(900 * (i + 1))
  }
  for (let i = 0; i < 2; i++) {
    const g = await geocoderServeur(adresse, codePostal, ville)
    if (g) return g
    await pause(1200)
  }
  return null
}
