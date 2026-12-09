'use client'

/**
 * PLANNING — kanban par statut.
 *
 * Remplace le calendrier mensuel (type Google Agenda) livre juste avant :
 * Romain a compare deux maquettes (calendrier vs kanban par statut) dans un
 * artifact et a explicitement choisi le kanban (27/10) -- le calendrier
 * n etait pas le bon livrable, pas une regression a corriger plus tard.
 *
 * Regle inchangee (deja valable sur le calendrier qu il remplace) : une carte
 * par OPERATION (super event ou event autonome), jamais une carte par
 * station individuelle -- un super event a 8 stations ne doit pas afficher 8
 * cartes identiques le meme jour. lib/operations.ts (grouperOperations) fait
 * deja ce regroupement pour la fiche pro ; ce planning l utilise directement
 * au lieu de re-ecrire la logique.
 *
 * Statuts de colonne : lib/planningKanban.ts (grouperParStatut) -- voir ce
 * fichier pour pourquoi "archive" existe en plus des 3 statuts de
 * lib/types.ts.
 */
import { useEffect, useMemo, useState } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { fetchSuperEvents, type SuperEvent } from '@/lib/nds'
import { grouperOperations, libelleDates, operationsReelles, superEventsReels, type Operation } from '@/lib/operations'
import { supabase } from '@/lib/supabase'
import { grouperParStatut } from '@/lib/planningKanban'
import { PageHeader, EmptyState } from '@/components/dashboard/DashboardUI'
import { ACCENT_SUPER, ACCENT_ANIM } from '@/lib/charte'
import { Ico } from '@/lib/proicons'

export default function Page() {
  const { events, pros, partenaires, openDrawer } = useDashboard()
  const [supers, setSupers] = useState<SuperEvent[]>([])
  useEffect(() => { fetchSuperEvents().then(setSupers) }, [])

  const enseigne = (proId: string | null) => {
    const p = pros.find(x => x.id === proId)
    const pt = p?.partenaire_id ? partenaires.find(x => x.id === p.partenaire_id) : null
    return pt?.nom || p?.nom || null
  }

  // Une carte par OPERATION (super event ou event autonome), jamais par
  // station -- grouperOperations fait deja ce regroupement pour la fiche pro.
  /* Vraies opérations seulement : ni démos (sans pro), ni tests, ni gabarit, ni archivées (08/12). */
  const operations = useMemo(() => grouperOperations(
    operationsReelles(events).filter(e => !!e.pro_id && String(e.status) !== 'archived'),
    superEventsReels(supers),
  ), [events, supers])

  /* Parties réelles comptées en base : la colonne events.participants n'est pas tenue à jour
     (Nuits du Sud affichait 113 au lieu de 986). */
  const [parties, setParties] = useState<Map<string, number> | null>(null)
  const cleIds = operations.flatMap(o => o.stations.map(st => st.id)).join(',')
  useEffect(() => {
    if (!cleIds) return
    let on = true
    supabase.rpc('pro_participations_comptes', { p_event_ids: cleIds.split(',') }).then(r => {
      if (!on || r.error) return
      setParties(new Map(((r.data ?? []) as { event_id: string; n: number }[]).map(x => [x.event_id, Number(x.n)])))
    })
    return () => { on = false }
  }, [cleIds])

  const colonnes = useMemo(() => grouperParStatut(operations), [operations])

  const ouvrir = (op: Operation) => openDrawer(op.type === 'super' ? 'superevent' : 'event', op.id)

  const participants = (op: Operation) => op.stations.reduce((n, st) => n + (parties ? (parties.get(st.id) ?? 0) : (st.participants ?? 0)), 0)

  // Ligne secondaire discrete sous le repere principal (pastille + nom + date) :
  // enseigne ou nb de stations, puis nb de participants -- jamais empile en bloc.
  const sousInfo = (op: Operation) => {
    const parts: string[] = []
    if (op.type === 'super') {
      parts.push(`${op.stations.length} station${op.stations.length > 1 ? 's' : ''}`)
    } else {
      const e = enseigne(op.stations[0]?.pro_id ?? null)
      if (e) parts.push(e)
    }
    const n = participants(op)
    parts.push(`${n} partie${n > 1 ? 's' : ''}`)
    if (op.dateD) parts.unshift(libelleDates(op.dateD, op.dateF))
    return parts.join(' · ')
  }

  return (
    <div className="sa-content">
      <PageHeader title="Planning" subtitle="Super events et animations, par statut" />

      {operations.length === 0 ? (
        <EmptyState icon="calendar" title="Aucune operation" desc="Créez votre première animation ou votre premier super event depuis la section Animations." />
      ) : (
        <div className="sa-kanban">
          {colonnes.map(col => (
            <section key={col.cle} className="sa-kb-col">
              <header className="sa-kb-tete">
                <span className="t">{col.titre}</span>
                <span className="n">{col.ops.length}</span>
              </header>
              <div className="sa-kb-corps">
                {col.ops.length === 0 && <div className="sa-kb-vide">—</div>}
                {col.ops.map(op => {
                  const accent = op.type === 'super' ? ACCENT_SUPER : ACCENT_ANIM
                  return (
                    <button
                      key={op.cle}
                      className="sa-kb-vignette"
                      onClick={() => ouvrir(op)}
                      title={`Ouvrir ${op.nom}`}
                    >
                      <div className="sa-kb-ligne">
                        <span className="sa-kb-pastille" style={{ background: `${accent}20`, color: accent }}>
                          <Ico k={op.type === 'super' ? 'star' : 'ticket'} size={14} />
                        </span>
                        {/* Date passée sur la 2e ligne : à côté du nom, elle le coupait (« TE… », « Nui… »). */}
                        <span className="sa-kb-nom" style={{ whiteSpace: 'normal' }}>{op.nom}</span>
                      </div>
                      <div className="sa-kb-sub">{sousInfo(op)}</div>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
