'use client'

/**
 * Carte d un super event — deux couches SEPAREES : stations et commerces partenaires.
 *
 * Romain, 02/09 : « la carte doit fonctionner par super event, on doit avoir une
 * carte independante a chaque super event pour ne rien melanger ».
 * CONSTAT EN BASE : la carte ne filtrait sur RIEN. Elle chargeait tous les
 * events porteurs d un super_event_id, tous super events confondus — soit
 * 22 stations de « Nuits du Sud 2026 » PLUS 22 stations de « Master — Super
 * Event (marque blanche) », d ou les 44 points annonces et les doublons dans la
 * liste (« Assurance Charvolin » deux fois, « NDS · Bar 1 » deux fois...).
 * Ce n etait pas un bug d affichage : deux operations distinctes etaient
 * superposees sur la meme carte.
 *
 * Les deux couches ne se melangent jamais. Une station n est pas un commerce : elles
 * n ont ni le meme role, ni le meme public, ni les memes horaires. Les afficher
 * ensemble sans distinction produirait une carte illisible et des comptages faux.
 *
 * Un point sans coordonnees n est PAS affiche au centre par defaut : il est listee
 * comme « à placer ». Poser un marqueur a une position inventee revient a fabriquer
 * de la donnee.
 *
 * Le glisser-deposer enregistre immediatement la position.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SuperEventMap, { type Lieu } from '@/app/se/_components/SuperEventMap'
import { chargerLogosStations } from '@/lib/seReperes'
import { PageHeader, EmptyState } from '@/components/dashboard/DashboardUI'
import { supabase } from '@/lib/supabase'
import { fetchSuperEvents, superEventParDefaut, type SuperEvent } from '@/lib/nds'
import { superEventsReels } from '@/lib/operations'

import { usePorteeInitiale } from '@/lib/portee'
import { useDashboard } from '@/contexts/DashboardContext'
interface Point {
  id: string
  nom: string
  latitude: number | null
  longitude: number | null
  ville?: string | null
  logo?: string | null
}

type Couche = 'stations' | 'partenaires'

async function fetchStations(se: string): Promise<Point[]> {
  const { data, error } = await supabase
    .from('events')
    .select('id,nom,lat,lng,lieu')
    .eq('super_event_id', se)
    .order('nom')
  if (error) { console.error('[carte stations]', error.message); return [] }
  return ((data ?? []) as { id: string; nom: string | null; lat: number | null; lng: number | null; lieu: string | null }[])
    .map(e => ({ id: e.id, nom: e.nom ?? e.id, latitude: e.lat, longitude: e.lng, ville: e.lieu }))
}

async function fetchCommerces(se: string): Promise<Point[]> {
  const { data, error } = await supabase
    .from('partenaires')
    .select('id,nom,latitude,longitude,ville,image_url')
    .eq('super_event_id', se)
    .order('nom')
  if (error) { console.error('[carte partenaires]', error.message); return [] }
  return ((data ?? []) as { id: string; nom: string | null; latitude: number | null; longitude: number | null; ville: string | null; image_url: string | null }[])
    .map(p => ({ id: p.id, nom: p.nom ?? p.id, latitude: p.latitude, longitude: p.longitude, ville: p.ville, logo: (p.image_url || '').trim() || null }))
}

async function enregistrerPosition(couche: Couche, id: string, lat: number, lng: number) {
  /* Les deux tables ne nomment PAS leurs colonnes de la meme facon :
     events porte lat/lng, partenaires porte latitude/longitude. */
  const table = couche === 'stations' ? 'events' : 'partenaires'
  const champs = couche === 'stations' ? { lat, lng } : { latitude: lat, longitude: lng }
  const { error } = await supabase.from(table).update(champs).eq('id', id)
  if (error) console.error('[carte enregistrement]', error.message)
  return !error
}

export default function Page() {
  /* Aucun super event n est choisi d office : la portee de l URL (?se=) fait foi quand elle est
     donnee, sinon on prend le super event par defaut de la liste reelle. Avant, l ecran demarrait
     sur un super event ecrit en dur, meme ouvert depuis la fiche d un autre. */
  const [se, setSe] = useState<string>('')
  const porteeUrl = usePorteeInitiale()
  const { openDrawer } = useDashboard()
  /* Ligne touchée dans la liste : son point grossit et la carte s'y recentre. */
  const [choisi, setChoisi] = useState<string | null>(null)
  const [supers, setSupers] = useState<SuperEvent[] | null>(null)
  useEffect(() => { if (porteeUrl.se) setSe(porteeUrl.se) }, [porteeUrl.se])
  useEffect(() => {
    /* porteeUrl.se vaut undefined tant que l URL n est pas lue, puis null quand elle ne porte pas ?se=. */
    if (se || porteeUrl.se !== null || !supers) return
    const d = superEventParDefaut(supers)
    if (d) setSe(d.id)
  }, [se, porteeUrl.se, supers])
  const [couche, setCouche] = useState<Couche>('stations')
  const [stations, setStations] = useState<Point[]>([])
  const [commerces, setCommerces] = useState<Point[]>([])
  const [logosStations, setLogosStations] = useState<Record<string, string>>({})
  const [charge, setCharge] = useState(true)
  const [message, setMessage] = useState<string | null>(null)

  /* Rempli par la carte : centre affiche, pour « Placer » un point sans position. */
  const centreRef = useRef<(() => [number, number] | null) | null>(null)

  /* Ni gabarit ni super events de test dans le choix. */
  useEffect(() => { fetchSuperEvents().then(l => setSupers(superEventsReels(l))) }, [])
  const choix = supers ?? []
  const courant = choix.find(x => x.id === se) ?? null

  const recharger = useCallback(() => {
    setCharge(true)
    // On vide AVANT de recharger : sinon, en changeant de super event, on voit
    // les points du precedent sous le nom du nouveau pendant toute la requete.
    setStations([]); setCommerces([])
    if (!se) { setCharge(false); return }
    Promise.all([fetchStations(se), fetchCommerces(se)])
      .then(([s2, c]) => { setStations(s2); setCommerces(c) })
    chargerLogosStations(se).then(setLogosStations)
      .finally(() => setCharge(false))
  }, [se])

  useEffect(recharger, [recharger])

  const points = couche === 'stations' ? stations : commerces
  const places = useMemo(() => points.filter(p => p.latitude != null && p.longitude != null), [points])
  const aPlacer = useMemo(() => points.filter(p => p.latitude == null || p.longitude == null), [points])

  /* Une seule carte pour tout Flowin : MapLibre / OpenFreeMap, repères ronds de 44 px (SuperEventMap). */
  const lieux: Lieu[] = useMemo(() => points.map(p => ({
    id: p.id, nom: p.nom, lat: p.latitude, lng: p.longitude,
    logo: couche === 'stations' ? (logosStations[p.id] ?? null) : (p.logo ?? null),
  })), [points, couche, logosStations])

  /* Enregistrement immédiat de la position (glisser-déposer ou « Placer ») ; en démo l'écriture est court-circuitée. */
  const deplacer = useCallback(async (id: string, lat: number, lng: number) => {
    const p = points.find(x => x.id === id)
    const nom = p?.nom ?? id
    const la = +lat.toFixed(6), ln = +lng.toFixed(6)
    const ok = await enregistrerPosition(couche, id, la, ln)
    setMessage(ok ? `${nom} · position enregistrée` : `${nom} · échec de l'enregistrement`)
    setTimeout(() => setMessage(null), 2600)
    if (ok) {
      const maj = (l: Point[]) => l.map(x => (x.id === id ? { ...x, latitude: la, longitude: ln } : x))
      if (couche === 'stations') setStations(maj); else setCommerces(maj)
    }
  }, [couche, points])

  function placerAuCentre(id: string) {
    const c = centreRef.current ? centreRef.current() : null
    if (!c) { setMessage('Carte non prête'); setTimeout(() => setMessage(null), 2000); return }
    deplacer(id, c[0], c[1])
  }

  return (
    /* Super Event = orange (bleu = animations) : onglets et boutons de cette page. */
    <div className="sa-page" data-carte-se style={{ ['--sa-accent' as string]: '#C2410C', ['--sa-accent-dark' as string]: '#9A3412' } as React.CSSProperties}>
      <PageHeader
        title="Carte du super event"
        subtitle={courant?.nom ?? (se || 'Aucun super event')}
        actions={<button className="sa-btn" onClick={recharger}>Recharger</button>}
      />

      {/* Une carte PAR super event. Le choix est une liste déroulante : la rangée de boutons défilait de côté sur téléphone. */}
      {choix.length > 1 && (
        <select aria-label="Super event" data-choix-se value={se} onChange={e => setSe(e.target.value)}
          style={{ display: 'block', width: '100%', maxWidth: 420, minHeight: 44, marginBottom: 12, padding: '0 10px', border: '1px solid var(--sa-border)', borderRadius: 10, background: 'var(--sa-card)', color: 'var(--sa-text)', fontFamily: 'inherit', fontSize: 14, fontWeight: 700 }}>
          {!courant && <option value="">Choisir un super event</option>}
          {choix.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}
        </select>
      )}

      <div style={{ display: 'inline-flex', gap: 4, background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: 4, marginBottom: 12 }}>
        {([['stations', `Stations (${stations.length})`], ['partenaires', `Partenaires (${commerces.length})`]] as const).map(([k, l]) => (
          <button
            key={k}
            className={`sa-btn sm${couche === k ? ' primary' : ''}`}
            onClick={() => setCouche(k)}
            style={{ borderRadius: 7 }}
          >
            {l}
          </button>
        ))}
      </div>

      <div data-aide-carte style={{ fontSize: 13, color: 'var(--sa-muted)', marginBottom: 10, lineHeight: 1.4 }}>
        <b>{places.length} placé{places.length > 1 ? 's' : ''}</b> sur {points.length}{aPlacer.length > 0 && <> · <b>{aPlacer.length} à placer</b></>}. Glisse un point pour le déplacer.
      </div>

      {message && (
        <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 8, color: '#2f7d4f' }}>{message}</div>
      )}

      <style>{`.nds-carte-grille{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:14px;align-items:start}
@media (max-width:760px){.nds-carte-grille{grid-template-columns:minmax(0,1fr)}.nds-carte-grille>div:first-child{height:420px!important}
/* Téléphone : la liste suit la page (plus de zone qui défile dans la page : son haut paraissait coupé). */
.nds-carte-grille>div[data-liste-carte]{max-height:none!important;overflow:visible!important}}`}</style>
      <div className="nds-carte-grille">
        <div style={{ height: 540, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--sa-border)', position: 'relative', zIndex: 0 }}>
          <SuperEventMap lieux={lieux} height="100%" reperes editable onMove={deplacer} centreRef={centreRef} selId={choisi}
            onSelect={couche === 'stations' ? (id => openDrawer('event', id, 'stats')) : (id => openDrawer('partenaire', id))} />
        </div>

        <div data-liste-carte style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 14, padding: 14, maxHeight: 540, overflow: 'auto' }}>
          <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>
            {couche === 'stations' ? 'Stations' : 'Partenaires'}
          </div>

          {charge && <div className="sa-muted" style={{ fontSize: 11.5 }}>Chargement…</div>}

          {!charge && !points.length && (
            <EmptyState icon="pin" title="Aucun point" desc="Aucun élément à afficher sur cette couche." />
          )}

          {!charge && points.map(p => {
            const place = p.latitude != null && p.longitude != null
            return (
              <div
                key={p.id}
                data-point-liste={p.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7, minHeight: 44,
                  borderBottom: '1px solid var(--sa-border)',
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 9, height: 9, borderRadius: '50%', flex: 'none',
                    background: place ? '#C2410C' : 'var(--sa-border)',
                  }}
                />
                {place
                  ? <button type="button" aria-pressed={choisi === p.id} onClick={() => setChoisi(choisi === p.id ? null : p.id)}
                      style={{ flex: 1, minWidth: 0, minHeight: 44, border: 0, background: 'none', padding: 0, textAlign: 'left', fontFamily: 'inherit', fontSize: 14, fontWeight: choisi === p.id ? 800 : 600, color: choisi === p.id ? 'var(--sa-accent)' : 'var(--sa-text)', cursor: 'pointer', overflowWrap: 'anywhere' }}>{p.nom}</button>
                  : <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</span>}
                {!place && (
                  <button className="sa-btn sm" style={{ minHeight: 44 }} onClick={() => placerAuCentre(p.id)}>Placer</button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
