'use client'

/**
 * Joueurs et gagnants d'UNE station (Romain, 09/12/2026). Lecture par les RPC securisees joueurs_station /
 * gagnants_station (sql/2026-12-09-station-joueurs-gagnants.sql) : Super Admin, pro de la station ou organisateur
 * du super event. Coordonnees visibles seulement avec le consentement du joueur (sauf Super Admin).
 */
import { useEffect, useState } from 'react'
import { supabase, sessionOuverte } from '@/lib/supabase'
import { CARD, TH, TD, MUTED } from '@/lib/proui'

type Joueur = { prenom: string | null; nom: string | null; email: string | null; tel: string | null; genre: string | null; tranche_age: string | null; ville: string | null; optin: boolean; nb_parties: number; derniere: string | null }
type Gagnant = { lot_nom: string | null; prenom: string | null; nom: string | null; email: string | null; tel: string | null; statut: string | null; ticket_code: string | null; gagne_le: string | null }

const STATUT: Record<string, string> = { retire: 'Remis', actif: 'À remettre' }
const nomJ = (x: { prenom: string | null; nom: string | null }) => [x.prenom, x.nom].filter(Boolean).join(' ') || 'Joueur'
const contact = (x: { email: string | null; tel: string | null }) => [x.email, x.tel].filter(Boolean).join(' · ')
const fr = (d: string | null) => (d ? d.split('-').reverse().join('/') : '')

export default function JoueursGagnantsStation({ eventId, titre }: { eventId: string; titre?: string }) {
  const [etat, setEtat] = useState<'charge' | 'ok' | 'sans-session' | 'erreur'>('charge')
  const [joueurs, setJoueurs] = useState<Joueur[]>([])
  const [gagnants, setGagnants] = useState<Gagnant[]>([])
  const [onglet, setOnglet] = useState<'gagnants' | 'joueurs'>('gagnants')

  useEffect(() => {
    let fini = false
    ;(async () => {
      if (!(await sessionOuverte())) { if (!fini) setEtat('sans-session'); return }
      const [j, g] = await Promise.all([
        supabase.rpc('joueurs_station', { p_event_id: eventId }),
        supabase.rpc('gagnants_station', { p_event_id: eventId }),
      ])
      if (fini) return
      if (j.error || g.error) { setEtat('erreur'); return }
      setJoueurs((j.data ?? []) as Joueur[]); setGagnants((g.data ?? []) as Gagnant[]); setEtat('ok')
    })()
    return () => { fini = true }
  }, [eventId])

  const puce = (k: 'gagnants' | 'joueurs', label: string) => (
    <button type="button" onClick={() => setOnglet(k)} style={{ minHeight: 40, padding: '0 14px', borderRadius: 50, fontWeight: 800, fontSize: 13, cursor: 'pointer',
      border: onglet === k ? 'none' : '1.5px solid #E2DED8', background: onglet === k ? '#1B3A5C' : '#fff', color: onglet === k ? '#fff' : '#1B3A5C' }}>{label}</button>
  )

  return (
    <div data-joueurs-gagnants={eventId} style={{ ...CARD, overflowX: 'auto' }}>
      {titre && <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>{titre}</div>}
      {etat === 'charge' && <div style={{ fontSize: 13, ...MUTED }}>Chargement…</div>}
      {etat === 'sans-session' && <div style={{ fontSize: 13, ...MUTED }}>Connectez-vous pour voir la liste des joueurs et des gagnants.</div>}
      {etat === 'erreur' && <div style={{ fontSize: 13, color: '#B45309', fontWeight: 700 }}>Liste indisponible pour le moment.</div>}
      {etat === 'ok' && <>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {puce('gagnants', `Gagnants · ${gagnants.length}`)}
          {puce('joueurs', `Joueurs · ${joueurs.length}`)}
        </div>
        {onglet === 'gagnants' && (gagnants.length === 0 ? <div style={{ fontSize: 13, ...MUTED }}>Aucun gagnant.</div> : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
            <thead><tr><th style={TH}>Gagnant</th><th style={TH}>Lot</th><th style={TH}>Statut</th><th style={TH}>Date</th></tr></thead>
            <tbody>{gagnants.map((x, i) => (
              <tr key={i}><td style={TD}><div style={{ fontWeight: 800 }}>{nomJ(x)}</div><div style={{ fontSize: 12, ...MUTED }}>{contact(x)}</div></td>
                <td style={TD}>{x.lot_nom ?? '—'}</td><td style={TD}>{STATUT[x.statut ?? ''] ?? x.statut ?? ''}</td><td style={{ ...TD, ...MUTED }}>{fr(x.gagne_le)}</td></tr>
            ))}</tbody>
          </table>
        ))}
        {onglet === 'joueurs' && (joueurs.length === 0 ? <div style={{ fontSize: 13, ...MUTED }}>Aucun joueur.</div> : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
            <thead><tr><th style={TH}>Joueur</th><th style={TH}>Profil</th><th style={TH}>Parties</th><th style={TH}>Dernière</th></tr></thead>
            <tbody>{joueurs.map((x, i) => (
              <tr key={i}><td style={TD}><div style={{ fontWeight: 800 }}>{nomJ(x)}</div><div style={{ fontSize: 12, ...MUTED }}>{contact(x)}</div></td>
                <td style={TD}>{[/^(f|femme|fille)$/i.test(x.genre ?? '') ? 'Femme' : /^(h|homme|garçon|garcon)$/i.test(x.genre ?? '') ? 'Homme' : '', x.tranche_age, x.ville].filter(Boolean).join(' · ')}</td>
                <td style={TD}>{x.nb_parties}</td><td style={{ ...TD, ...MUTED }}>{fr(x.derniere)}</td></tr>
            ))}</tbody>
          </table>
        ))}
      </>}
    </div>
  )
}
