import { rpcAbsente } from '@/lib/rpcRepli'
import Link from 'next/link'
import { fetchProDashboard } from '@/lib/pro'
import { fetchJours, fetchStations, fetchRapportPoints } from '@/lib/nds'
import { fetchEventSuperEventStats } from '@/lib/dashboard'
import { supabase } from '@/lib/supabase'
import ProShell from '@/components/pro/ProShell'
import ParcoursMobil from '@/components/pro/ParcoursMobil'
import { CARD, TH, TD, MUTED, H1, SUB, ACC } from '@/lib/proui'
import { grouperParTheme } from '@/lib/themesBonus'
import JoueursGagnantsStation from '@/components/pro/JoueursGagnantsStation'
import { Camembert } from '@/components/dashboard/Camembert'
import StockLotsSuperEvent from '@/components/pro/StockLotsSuperEvent'
import { fetchStatsQr, partsProvenance } from '@/lib/qrTraces'

const fr = (d: string) => { const p = d.split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : d }

export default async function ProStationPage({ params, searchParams }: { params: { event: string }, searchParams: { pro?: string; jour?: string } }) {
  const proId = searchParams.pro ?? ''
  const data = await fetchProDashboard(proId)
  let ev = data.events.find(e => e.id === params.event)
  /* 09/12 : l'organisateur du super event (Ville de Vence) ouvre aussi les stations des pros rattaches. */
  if (!ev && proId) {
    const { data: evx } = await supabase.from('events').select('*').eq('id', params.event).maybeSingle()
    const seIdx = (evx as { super_event_id?: string | null } | null)?.super_event_id
    if (evx && seIdx) {
      const { data: sex } = await supabase.from('super_events').select('pro_id').eq('id', seIdx).maybeSingle()
      if ((sex as { pro_id?: string | null } | null)?.pro_id === proId) ev = evx as typeof data.events[number]
    }
  }
  const q = proId ? `&pro=${encodeURIComponent(proId)}` : ''

  if (!ev) {
    return <ProShell proName={data.pro?.nom ?? 'Mon établissement'} proId={proId} active="super">
      <h1 style={H1}>Station introuvable</h1>
      <div style={SUB}>Cette station n'appartient pas à votre espace.</div>
    </ProShell>
  }

  /* Le super event est celui de CETTE station -- plus le premier venu (famille D). */
  const seId = ev.super_event_id ?? null
  const jours = seId ? await fetchJours(seId) : []
  const jourSel = searchParams.jour ?? jours[jours.length - 1]?.jour ?? null
  const stationsJour = seId ? await fetchStations(jourSel, seId) : []
  const stat = stationsJour.find(s => s.event_id === ev.id)

  /* Bilan sur TOUTE la periode du festival (pas seulement le jour selectionne) : reutilise le RPC
   * super_event_rapport_points deja cable cote SA (rapport-points/page.tsx). PointJeu contient deja
   * score_moyen, ont_rejoue, optin, avec_coordonnees, repondants_bonus/rse/bv, heure_pic -- rien de
   * recalcule ici, on filtre juste au point de cette station. */
  const rapport = seId ? await fetchRapportPoints(seId) : null
  const pointStation = rapport?.points.find(p => p.event_id === ev.id) ?? null

  /* Tickets/gains emis sur cette station : fonction deja cablee cote SA (ProClient.tsx, onglet tirage). */
  const ticketsGains = await fetchEventSuperEventStats(ev.id)
  /* D'où viennent les joueurs de cette station (10/12) : QR papier / lien digital. */
  const provenanceParts = partsProvenance(await fetchStatsQr([ev.id]))

  /* Reponses reelles : score + bonus_answers, filtres event + jour, cles decouvertes dynamiquement (aucun nom de question code en dur) */
  let scoreDist: Record<string, number> = {}
  let bonusTally: Record<string, Record<string, number>> = {}
  let nbReponses = 0
  {
    /* Sécurité joueurs partie C (19/11) : rendu serveur sans session -> RPC, repli direct si absente. */
    const lp = await supabase.rpc('pro_participations_lignes', { p_event_ids: [ev.id], p_jour: jourSel ?? null })
    let query = supabase.from('participations').select('score,bonus_answers,played_date').eq('event_id', ev.id)
    if (jourSel) query = query.eq('played_date', jourSel)
    const { data: parts } = !rpcAbsente(lp.error) ? lp : await query
    ;(parts ?? []).forEach((p: any) => {
      const s = String(p.score ?? '—')
      scoreDist[s] = (scoreDist[s] ?? 0) + 1
      const ba = p.bonus_answers
      if (ba && typeof ba === 'object') {
        const keys = Object.keys(ba)
        if (keys.length) nbReponses++
        keys.forEach(k => {
          const v = Array.isArray(ba[k]) ? ba[k].join(', ') : String(ba[k])
          bonusTally[k] = bonusTally[k] ?? {}
          bonusTally[k][v] = (bonusTally[k][v] ?? 0) + 1
        })
      }
    })
  }

  /* Ouverture / finition / coupures reseau : source reelle visites.etape (etape='quiz'/'resultats'/'err:reprise-reseau') */
  let ontOuvert = 0, ontFini = 0, coupures = 0
  const ent = await supabase.rpc('visites_entonnoir', { p_event_id: ev.id, p_jour: jourSel ?? null })
  if (!rpcAbsente(ent.error)) {
    /* Sécurité joueurs (19/11) : rendu serveur sans session -> comptes agrégés par RPC. */
    const e0 = (Array.isArray(ent.data) ? ent.data[0] : ent.data) as { ont_ouvert?: number; ont_fini?: number; coupures?: number } | null
    ontOuvert = Number(e0?.ont_ouvert) || 0; ontFini = Number(e0?.ont_fini) || 0; coupures = Number(e0?.coupures) || 0
  } else {
    let vq = supabase.from('visites').select('etape,visiteur_id,created_at').eq('event_id', ev.id)
    const { data: vis } = await vq
    const filtered = jourSel ? (vis ?? []).filter((v: any) => (v.created_at ?? '').slice(0, 10) === jourSel) : (vis ?? [])
    ontOuvert = new Set(filtered.filter((v: any) => v.etape === 'quiz').map((v: any) => v.visiteur_id)).size
    ontFini = new Set(filtered.filter((v: any) => v.etape === 'resultats').map((v: any) => v.visiteur_id)).size
    coupures = filtered.filter((v: any) => v.etape === 'err:reprise-reseau').length
  }
  const finitionPct = ontOuvert ? Math.round((ontFini / ontOuvert) * 100) : null

  const kpi = (v: React.ReactNode, k: string) => <div style={{ ...CARD, flex: 1, minWidth: 130 }}><div style={{ fontSize: 26, fontWeight: 900, letterSpacing: '-1px' }}>{v}</div><div style={{ fontSize: 12, color: '#8a7e93', marginTop: 2 }}>{k}</div></div>

  return (
    <ProShell proName={data.pro?.nom ?? 'Mon établissement'} proId={proId} active="super">
      <div style={{ fontSize: 13, marginBottom: 6 }}><Link href={seId ? `/pro/super?pro=${encodeURIComponent(proId)}&se=${encodeURIComponent(seId)}` : `/pro/events?pro=${encodeURIComponent(proId)}`} style={{ color: ACC, textDecoration: 'none', fontWeight: 700 }}>{seId ? '← Mes stations' : '← Mes animations'}</Link></div>
      <h1 style={H1}>{ev.nom}</h1>
      <div style={{ ...SUB, marginBottom: 16 }}>Activité par jour — sélectionnez une date.</div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {jours.map(j => (
          <Link key={j.jour} href={`/pro/super/${ev.id}?jour=${j.jour}${q}`}
            style={{
              textDecoration: 'none', fontSize: 12.5, fontWeight: 700, borderRadius: 20, padding: '6px 12px',
              border: `1.5px solid ${j.jour === jourSel ? ACC : '#DCE3EC'}`,
              background: j.jour === jourSel ? 'rgba(59,92,196,.08)' : '#fff',
              color: j.jour === jourSel ? ACC : '#1B3A5C',
            }}>
            {fr(j.jour)}{j.hors_periode ? ' (hors période)' : ''}
          </Link>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        {kpi(stat?.joueurs ?? 0, 'joueurs ce jour')}
        {kpi(stat?.commencees ?? 0, 'parties commencées')}
        {kpi(stat?.terminees ?? 0, 'parties terminées')}
        {kpi(stat?.scans ?? 0, 'flashs QR')}
        {kpi(stat?.visiteurs ?? 0, 'visiteurs')}
      </div>

      {pointStation && (
        <div style={{ ...CARD, marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>
            Bilan sur toute la période du festival
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {kpi(pointStation.score_moyen != null ? pointStation.score_moyen.toFixed(1) : '—', 'score moyen')}
            {kpi(pointStation.ont_rejoue, 'ont rejoué')}
            {kpi(pointStation.joueurs ? `${Math.round((pointStation.optin / pointStation.joueurs) * 100)}%` : '—', 'opt-in')}
            {kpi(pointStation.avec_coordonnees, 'avec coordonnées')}
            {kpi(pointStation.heure_pic != null ? `${pointStation.heure_pic}h` : '—', 'heure de pic')}
          </div>
          <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>
            Borné aux dates du super event — mêmes chiffres que le bilan de l’organisateur.
          </div>
        </div>
      )}

      <JoueursGagnantsStation eventId={ev.id} titre="Joueurs et gagnants de cette station" />

      <div style={{ ...CARD, marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>
          Tickets &amp; gains émis sur cette station
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {kpi(ticketsGains.tickets, 'tickets émis')}
          {kpi(ticketsGains.gains, 'gains émis')}
          {kpi(ticketsGains.gainsUtilises, 'gains retirés')}
        </div>
      </div>

      <StockLotsSuperEvent eventIds={[ev.id]} seId={seId} />
      {provenanceParts.length > 0 && <div style={{ marginBottom: 14 }}><Camembert titre="D'où viennent vos joueurs" parts={provenanceParts} unite="joueurs" /></div>}

      <div style={{ ...CARD, marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>Taux de finition du quiz</div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {kpi(ontOuvert, 'ont ouvert')}
          {kpi(ontFini, 'ont fini')}
          {kpi(finitionPct !== null ? `${finitionPct}%` : '—', 'finition')}
          {kpi(coupures, 'coupures réseau')}
        </div>
        <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 8 }}>Coupures réseau = reprises après perte de connexion pendant le jeu (source : suivi de parcours réel).</div>
      </div>

      <div style={{ ...CARD, marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>Scores obtenus (quiz)</div>
        {Object.keys(scoreDist).length === 0 ? <div style={{ fontSize: 13, ...MUTED }}>Aucune partie ce jour-là.</div> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Score</th><th style={TH}>Joueurs</th></tr></thead>
            <tbody>{Object.entries(scoreDist).sort((a, b) => Number(b[0]) - Number(a[0])).map(([s, n]) => (
              <tr key={s}><td style={TD}>{s}</td><td style={TD}>{n}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div style={CARD}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>Réponses aux questions bonus{nbReponses ? ` (${nbReponses} joueurs ont répondu)` : ''}</div>
        {Object.keys(bonusTally).length === 0 ? <div style={{ fontSize: 13, ...MUTED }}>Aucune réponse bonus ce jour-là.</div> : (
          grouperParTheme(bonusTally).map(g => (
            <div key={g.theme} data-theme-bonus={g.theme} style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#C2410C', marginBottom: 8 }}>{g.theme}</div>
              {g.questions.map(([question, vals]) => (
            <div key={question} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>{question}</div>
              {Object.entries(vals).sort((a, b) => b[1] - a[1]).map(([v, n]) => (
                <div key={v} style={{ display: 'flex', gap: 8, fontSize: 12.5, padding: '3px 0', color: '#334155' }}>
                  <span style={{ flex: 1 }}>{v}</span><span style={{ fontWeight: 800 }}>{n}</span>
                </div>
              ))}
            </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* FAMILLE I — un event qui existe se previsualise par son vrai parcours. */}
      <div style={CARD}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#8a7e93', marginBottom: 10 }}>Aperçu du parcours joueur</div>
        <ParcoursMobil events={[{ id: ev.id, module: ev.module, nom: ev.nom, super_event_id: ev.super_event_id }]} showTitle={false} />
      </div>
    </ProShell>
  )
}
