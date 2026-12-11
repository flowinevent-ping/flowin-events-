'use client'

/**
 * Stock de billets par lot d'un super event (Romain, 10/12/2026) : en jeu / gagnés / retirés.
 * `tirages` est fermé à la clé publique (sécurité partie C, 19/11) : lecture DANS LE NAVIGATEUR avec la session
 * (pro, organisateur ou Super Admin dans l'espace du pro), jamais dans le composant serveur.
 * Un tirage ne porte que `lot_nom` (pas de lot_id) : appariement par nom, comme partout ailleurs.
 *   gagnés  = tirages non annulés du lot ;
 *   retirés = gagnés dont le lot a été remis (retire_at ou statut 'retire') ;
 *   en jeu  = quantité du lot moins gagnés (jamais négatif).
 */
import { useEffect, useState } from 'react'
import { supabase, sessionOuverte } from '@/lib/supabase'
import { CARD, MUTED } from '@/lib/proui'

type Ligne = { nom: string; enJeu: number; gagnes: number; retires: number }

export default function StockLotsSuperEvent({ eventIds, seId }: { eventIds: string[]; seId: string | null }) {
  const [etat, setEtat] = useState<'charge' | 'ok' | 'sans-session' | 'erreur'>('charge')
  const [lignes, setLignes] = useState<Ligne[]>([])
  const cle = eventIds.join(',')

  useEffect(() => {
    let fini = false
    ;(async () => {
      if (!eventIds.length) { setLignes([]); setEtat('ok'); return }
      if (!(await sessionOuverte())) { if (!fini) setEtat('sans-session'); return }
      const ids = eventIds.map(i => `"${i}"`).join(',')
      const filtre = `event_id.in.(${ids})` + (seId ? `,super_event_id.eq.${seId}` : '')
      const [l, t] = await Promise.all([
        supabase.from('lots').select('id,event_id,nom,titre,quantite').in('event_id', eventIds),
        supabase.from('tirages').select('lot_nom,statut,retire_at,event_id').or(filtre).neq('statut', 'annule').limit(5000),
      ])
      if (fini) return
      if (l.error || t.error || !Array.isArray(l.data) || !Array.isArray(t.data)) { setEtat('erreur'); return }
      const parNom = new Map<string, Ligne>()
      ;(l.data as { nom: string | null; titre: string | null; quantite: number | null }[]).forEach(x => {
        const nom = String(x.nom ?? x.titre ?? '').trim()
        if (!nom) return
        const g = parNom.get(nom) ?? { nom, enJeu: 0, gagnes: 0, retires: 0 }
        g.enJeu += Number(x.quantite ?? 1) || 0
        parNom.set(nom, g)
      })
      const mesEvents = new Set(eventIds)
      ;(t.data as { lot_nom: string | null; statut: string | null; retire_at: string | null; event_id: string | null }[]).forEach(x => {
        /* Tirage d'une autre station du super event : jamais compté sur un lot homonyme de ces stations. */
        if (x.event_id && !mesEvents.has(x.event_id)) return
        const g = parNom.get(String(x.lot_nom ?? '').trim())
        if (!g) return
        g.gagnes++
        if (x.retire_at || x.statut === 'retire') g.retires++
      })
      const out = Array.from(parNom.values()).map(g => ({ ...g, enJeu: Math.max(0, g.enJeu - g.gagnes) }))
      out.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      setLignes(out); setEtat('ok')
    })()
    return () => { fini = true }
  }, [cle, seId]) // eslint-disable-line react-hooks/exhaustive-deps

  const chiffre = (v: number, k: string, couleur: string) => (
    <div style={{ flex: 1, minWidth: 64 }}>
      <div style={{ fontSize: 20, fontWeight: 900, color: couleur }}>{v}</div>
      <div style={{ fontSize: 11.5, ...MUTED }}>{k}</div>
    </div>
  )

  return (
    <div data-stock-lots style={CARD}>
      <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>Stock de billets</div>
      {etat === 'charge' && <div style={{ fontSize: 13, ...MUTED }}>Chargement…</div>}
      {etat === 'sans-session' && <div style={{ fontSize: 13, ...MUTED }}>Connectez-vous pour voir le stock.</div>}
      {etat === 'erreur' && <div style={{ fontSize: 13, color: '#B45309', fontWeight: 700 }}>Stock indisponible pour le moment.</div>}
      {etat === 'ok' && lignes.length === 0 && <div style={{ fontSize: 13, ...MUTED }}>Aucun lot.</div>}
      {etat === 'ok' && lignes.map(g => (
        <div key={g.nom} data-stock-lot style={{ padding: '10px 0', borderTop: '1px solid #EEF1F5' }}>
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>{g.nom}</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {chiffre(g.enJeu, 'en jeu', '#1B3A5C')}
            {chiffre(g.gagnes, 'gagnés', '#C2410C')}
            {chiffre(g.retires, 'retirés', '#1D9E75')}
          </div>
        </div>
      ))}
    </div>
  )
}
