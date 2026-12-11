'use client'

/**
 * TRAFIC D'UNE STATION (Romain, 11/12) : un seul écran, ouvert depuis la liste des stations d'un super event
 * et depuis un point de la carte. Il vit dans l'onglet « Trafic » de la fiche de l'animation.
 *
 * Rien n'est créé : passages, QR papier et lien digital viennent de station_tracking (la ligne de la station),
 * parties, joueurs, parties par jour et Sexe / Âge / Ville de operation_stats (composant VueDirect), les lots
 * de la table `lots` (quantité prévue) et de `tirages` (gagnés, retirés). Une donnée absente est dite
 * « non renseigné », jamais remplacée par un 0.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { tirageRetire } from '@/lib/operations'
import type { FlowinLot, FlowinPartenaire, FlowinPro } from '@/lib/types'
import { VueDirect } from './AccesSuperAdmin'
import { SectionHeader } from './DashboardUI'

export const cleNomLot = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

/** Stock / gagnés / retirés d'un lot : les trois tuiles de la fiche super event. `null` = non lu ou non renseigné. */
export function ChiffresLot({ stock, gagnes, retires }: { stock: number | null; gagnes: number | null; retires: number | null }) {
  const tuile: React.CSSProperties = { background: 'var(--sa-subtle)', borderRadius: 9, padding: '7px 6px', textAlign: 'center', minWidth: 0 }
  const n: React.CSSProperties = { display: 'block', fontSize: 20, fontWeight: 900, lineHeight: 1.1 }
  const l: React.CSSProperties = { display: 'block', fontSize: 13, color: 'var(--sa-muted)' }
  return (
    <div data-chiffres-lot style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6, marginTop: 8 }}>
      <div style={tuile}><b style={n}>{stock == null ? '—' : stock}</b><span style={l}>stock</span></div>
      <div style={tuile}><b style={n}>{gagnes == null ? '…' : gagnes}</b><span style={l}>gagnés</span></div>
      <div style={tuile}><b style={n}>{retires == null ? '…' : retires}</b><span style={l}>retirés</span></div>
    </div>
  )
}

/** Le commerce qui offre un lot : son nom et, si elle existe, son image (partenaires.image_url). */
export function EnteteCommerce({ nom, logo, detail }: { nom: string; logo?: string | null; detail?: string }) {
  const [casse, setCasse] = useState(false)
  return (
    <div data-commerce-lot={nom} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 8px', minWidth: 0 }}>
      {logo && !casse
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={logo} alt="" onError={() => setCasse(true)} style={{ flex: 'none', width: 36, height: 36, borderRadius: 10, objectFit: 'contain', background: '#fff', border: '1px solid var(--sa-border)' }} />
        : <span aria-hidden style={{ flex: 'none', width: 36, height: 36, borderRadius: 10, background: 'var(--sa-subtle)', color: 'var(--sa-accent)', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 16 }}>{(nom.trim().charAt(0) || '?').toUpperCase()}</span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere', color: 'var(--sa-text)' }}>{nom}</b>
        {detail && <span style={{ display: 'block', fontSize: 13, color: 'var(--sa-muted)' }}>{detail}</span>}
      </span>
    </div>
  )
}

/**
 * Comptes d'un super event : organisateur, pros des stations, partenaires rattachés. Un commerce à la fois
 * partenaire et pro ne compte qu'une fois : par pros.partenaire_id, sinon par la station du partenaire
 * (partenaires.event_id -> events.pro_id). UNE seule règle pour la liste et pour la fiche : les deux écrans
 * avaient chacun leur copie, et sans la liste des pros (session expirée) le total doublait (20 au lieu de 11).
 */
export function clesComptesSuperEvent(
  seId: string, orgaId: string | null | undefined,
  stations: { id: string; pro_id?: string | null }[],
  partenaires: Pick<FlowinPartenaire, 'id' | 'super_event_id' | 'event_id'>[],
  pros: Pick<FlowinPro, 'id' | 'partenaire_id'>[],
): { cle: string; role: 'Organisateur' | 'Station' | 'Partenaire'; partenaireId?: string }[] {
  const l: { cle: string; role: 'Organisateur' | 'Station' | 'Partenaire'; partenaireId?: string }[] = []
  if (orgaId) l.push({ cle: 'pro:' + orgaId, role: 'Organisateur' })
  stations.forEach(e => { if (e.pro_id) l.push({ cle: 'pro:' + e.pro_id, role: 'Station' }) })
  partenaires.filter(pt => pt.super_event_id === seId).forEach(pt => {
    const p = pros.find(x => x.partenaire_id === pt.id)
    const viaStation = pt.event_id ? stations.find(e => e.id === pt.event_id)?.pro_id : null
    const proId = p ? p.id : viaStation
    l.push(proId ? { cle: 'pro:' + proId, role: 'Partenaire', partenaireId: pt.id } : { cle: 'pt:' + pt.id, role: 'Partenaire', partenaireId: pt.id })
  })
  return l
}

interface TirageLot { id: string | number; lot_nom: string | null; partenaire_id: string | null; statut: string | null; retire_at: string | null }

export default function TraficStation({ eventId, seId, enLigne, lots, partenaires }: {
  eventId: string
  seId?: string | null
  enLigne?: { live: number; total: number }
  /** Lots déjà chargés par le tableau de bord (table `lots`). */
  lots: FlowinLot[]
  partenaires: FlowinPartenaire[]
}) {
  const lotsStation = useMemo(() => lots.filter(l => l.event_id === eventId), [lots, eventId])
  const idsPartenaires = useMemo(() => {
    const l = lotsStation.map(x => x.partenaire_id).filter(Boolean) as string[]
    return l.filter((x, i) => l.indexOf(x) === i)
  }, [lotsStation])
  const clePt = idsPartenaires.join(',')

  /* Gagnés et retirés : les tirages non annulés des lots de ce commerce dans ce super event ; pour une
     animation hors super event, ceux de l'animation. null = pas encore lu ou illisible. */
  const [tirages, setTirages] = useState<TirageLot[] | null>(null)
  useEffect(() => {
    setTirages(null)
    if (lotsStation.length === 0) return
    let on = true
    let q = supabase.from('tirages').select('id,lot_nom,partenaire_id,statut,retire_at').neq('statut', 'annule')
    q = seId && clePt ? q.eq('super_event_id', seId).in('partenaire_id', clePt.split(',')) : q.eq('event_id', eventId)
    q.then(r => { if (on) setTirages(r.error ? null : (r.data ?? []) as TirageLot[]) })
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, seId, clePt, lotsStation.length])

  const commerce = idsPartenaires.length === 1 ? partenaires.find(p => p.id === idsPartenaires[0]) : undefined

  return (
    <div data-trafic-station={eventId}>
      <VueDirect eventIds={[eventId]} seId={seId} enLigne={enLigne} station={eventId} />
      <SectionHeader>Lots</SectionHeader>
      {lotsStation.length === 0 && <div data-lots-absents style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Aucun lot rattaché à cette station.</div>}
      {commerce && <EnteteCommerce nom={commerce.nom} logo={(commerce.image_url || '').trim() || null} />}
      {lotsStation.map(l => {
        const nom = l.titre || l.nom
        const siens = tirages ? tirages.filter(t => cleNomLot(t.lot_nom) === cleNomLot(nom) && (!l.partenaire_id || !t.partenaire_id || t.partenaire_id === l.partenaire_id)) : null
        return (
          <div key={l.id} data-lot-station style={{ border: '1px solid var(--sa-border)', borderRadius: 12, background: 'var(--sa-card)', padding: 12, marginBottom: 8, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{nom || '—'}</div>
            <ChiffresLot stock={typeof l.quantite === 'number' ? l.quantite : null} gagnes={siens ? siens.length : null} retires={siens ? siens.filter(tirageRetire).length : null} />
          </div>
        )
      })}
    </div>
  )
}
