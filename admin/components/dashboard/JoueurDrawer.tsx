'use client'

import { useState, useMemo, useEffect } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { fetchJoueur, updateJoueur, deleteJoueur, fetchJoueurTicketsGains, fetchJoueurTirages, fetchJoueurParticipations, type SeTicketRow, type SeGainRow, type TirageRow, type ParticipationRow } from '@/lib/dashboard'
import { DrawerTabs, FieldRow, SectionHeader, StatusChip } from './DashboardUI'
import { btn } from '@/components/operations/BlocsOperations'
import { useMailGagnant } from '@/lib/mailGagnant'
import { fetchSuperEvents, type SuperEvent } from '@/lib/nds'
import { etatTirage, LIBELLE_ETAT_TIRAGE, marquerRelance } from '@/lib/operations'
import type { FlowinJoueur } from '@/lib/types'
import { Ico } from '@/lib/proicons'

function fmt(d?: string | null) {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('fr-FR')
}

export default function JoueurDrawer() {
  const { drawer, closeDrawer, setDrawerTab, joueurs, setJoueurs, events, lots } = useDashboard()
  useMailGagnant()
  const [edit, setEdit] = useState(drawer.edit)
  const [form, setForm] = useState<Partial<FlowinJoueur>>({})
  const [saving, setSaving] = useState(false)
  const [seTickets, setSeTickets] = useState<SeTicketRow[]>([])
  const [seGains, setSeGains] = useState<SeGainRow[]>([])
  const [tirages, setTirages] = useState<TirageRow[]>([])
  const [participations, setParticipations] = useState<ParticipationRow[]>([])
  /* Noms des operations (super events) pour afficher a quelle operation
     chaque gain appartient -- un joueur peut avoir joue a plusieurs
     operations au fil du temps (Romain, 20/10 : « s'il participe à
     plusieurs actions, on puisse avoir son historique »). */
  const [supers, setSupers] = useState<SuperEvent[]>([])
  useEffect(() => { fetchSuperEvents({ avecGabarit: true }).then(setSupers) }, [])

  const jListe = useMemo(() => joueurs.find(x => x.id === drawer.id), [joueurs, drawer.id])
  /* Joueur absent de la liste chargée (liste vide, ou lu après) : lecture directe avec le jeton SA. */
  const [jDirect, setJDirect] = useState<FlowinJoueur | null>(null)
  const [jRecherche, setJRecherche] = useState(false)
  useEffect(() => {
    setJDirect(null)
    if (!drawer.id || jListe) return
    let on = true
    setJRecherche(true)
    fetchJoueur(drawer.id).then(r => { if (on) { setJDirect(r); setJRecherche(false) } })
    return () => { on = false }
  }, [drawer.id, jListe])
  const j = jListe ?? jDirect ?? undefined

  useEffect(() => {
    if (!drawer.id) return
    let on = true
    fetchJoueurTicketsGains(drawer.id).then(r => { if (on) { setSeTickets(r.tickets); setSeGains(r.gains) } })
    fetchJoueurTirages(drawer.id).then(r => { if (on) setTirages(r) })
    fetchJoueurParticipations(drawer.id).then(r => { if (on) setParticipations(r) })
    return () => { on = false }
  }, [drawer.id])

  function operationNom(t: TirageRow): string {
    if (t.super_event_id) return supers.find(s => s.id === t.super_event_id)?.nom ?? t.super_event_id
    if (t.event_id) return events.find(e => e.id === t.event_id)?.nom ?? t.event_id
    return 'Opération inconnue'
  }
  /* Meme source de texte unique que partout ailleurs dans l app (fiche pro
     SA, compte pro, nds-lots) : /nds/mail-gagnant.js, jamais recopiee --
     complementaire a ce qui vient d etre construit pour la relance, pas un
     nouveau mecanisme concurrent. */
  function lienRelanceJoueur(t: TirageRow, type: 'relance' | 'merci') {
    if (!j) return undefined
    return window.flowinMailGagnant?.gmailUrl({
      joueur_nom: `${j.prenom ?? ''} ${j.nom ?? ''}`.trim(), email: j.email, lot_nom: t.lot_nom, lot_valeur: t.lot_valeur,
      ticket_code: t.ticket_code, retrait_token: t.retrait_token,
      type, operation: t.super_event_id ?? t.event_id ?? undefined, operation_nom: operationNom(t),
    })
  }

  if (!j) return (
    <div className="sa-drawer-empty">
      <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      <div>{jRecherche ? 'Chargement de la fiche…' : 'Joueur introuvable'}</div>
    </div>
  )

  const joueurLots   = lots.filter(l => (l as unknown as { assigne_a: string }).assigne_a === j.id)
  const ticketsByEvent = Array.from(
    seTickets.reduce((m, t) => { if (t.event_id) m.set(t.event_id, (m.get(t.event_id) || 0) + 1); return m }, new Map<string, number>())
  )

  function enterEdit() {
    setForm({ ...j })
    setEdit(true)
  }

  async function save() {
    if (!j) return
    setSaving(true)
    const ok = await updateJoueur(j.id, form)
    if (ok) {
      setJoueurs(joueurs.map(x => x.id === j.id ? { ...x, ...form } as FlowinJoueur : x))
    }
    setSaving(false)
    setEdit(false)
  }

  async function del() {
    if (!confirm(`Supprimer ${j.prenom} ${j.nom} ? Action irréversible.`)) return
    await deleteJoueur(j.id)
    setJoueurs(joueurs.filter(x => x.id !== j.id))
    closeDrawer()
  }

  const f = (k: keyof FlowinJoueur) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const tabs = [
    { id: 'infos', label: 'Infos' },
    { id: 'events', label: 'Historique de jeu', badge: participations.length },
    { id: 'lots', label: 'Lots', badge: joueurLots.length },
    { id: 'gagne', label: 'Lots gagnés', badge: tirages.length },
    { id: 'se', label: 'Tickets', badge: seTickets.length },
  ]

  const initials = ((j.prenom?.[0] ?? '') + (j.nom?.[0] ?? '')).toUpperCase() || '?'

  return (
    <>
      <div className="sa-drawer-h">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="sa-avatar">{initials}</div>
          <div>
            <div className="sa-drawer-title">{j.prenom} {j.nom}</div>
            <div className="sa-drawer-sub">{j.email} · {j.optin ? 'Opt-in' : 'No opt-in'}</div>
          </div>
        </div>
        <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      </div>

      <DrawerTabs tabs={tabs} active={drawer.tab} onSelect={setDrawerTab} />

      <div className="sa-drawer-body">
        {drawer.tab === 'infos' && !edit && (
          <>
            <FieldRow label="Prénom" value={j.prenom} />
            <FieldRow label="Nom" value={j.nom} />
            <FieldRow label="Email" value={<a href={`mailto:${j.email}`}>{j.email}</a>} />
            <FieldRow label="Téléphone" value={j.tel ? <a href={`tel:${j.tel}`}>{j.tel}</a> : '-'} />
            <FieldRow label="Ville" value={j.ville} />
            <FieldRow label="Code postal" value={j.code_postal} />
            <SectionHeader>Participation</SectionHeader>
            <FieldRow label="Ticket" value={j.ticket_code ? <code className="sa-code">{j.ticket_code}</code> : '-'} />
            <FieldRow label="Score" value={j.score_moy ?? '-'} />
            <FieldRow label="Gains" value={j.gains ?? 0} />
            <FieldRow label="Opt-in" value={j.optin ? 'Oui' : 'Non'} />
            <FieldRow label="Première visite" value={fmt(j.first_seen)} />
            <FieldRow label="Dernière visite" value={fmt(j.last_seen)} />
            <FieldRow label="Source" value={j.source} />
          </>
        )}

        {drawer.tab === 'infos' && edit && (
          <>
            <div className="sa-alert info"><Ico k="edit" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Mode édition</div>
            {(['prenom', 'nom', 'tel', 'ville', 'code_postal'] as (keyof FlowinJoueur)[]).map(k => (
              <div key={k} className="sa-field">
                <label className="sa-label">{k}</label>
                <input className="sa-input" value={(form[k] as string) ?? ''} onChange={f(k)} />
              </div>
            ))}
            <div className="sa-field">
              <label className="sa-label">Opt-in</label>
              <select className="sa-input" value={form.optin ? '1' : '0'}
                onChange={e => setForm(p => ({ ...p, optin: e.target.value === '1' }))}>
                <option value="1">Oui</option>
                <option value="0">Non</option>
              </select>
            </div>
          </>
        )}

        {drawer.tab === 'events' && (
          <>
            <SectionHeader>{participations.length} partie{participations.length > 1 ? 's' : ''}</SectionHeader>
            {participations.length === 0 && <div className="sa-empty-inline">Aucune partie enregistrée</div>}
            {participations.map(p => {
              const ev = events.find(e => e.id === p.event_id)
              const heure = p.started_at ?? p.created_at
              const reponses = p.bonus_answers && Object.keys(p.bonus_answers).length > 0 ? p.bonus_answers : null
              return (
                <div key={p.id} className="sa-list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <div style={{ fontWeight: 700 }}>{ev?.nom ?? p.event_id}</div>
                    {ev && <StatusChip status={ev.status} />}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>
                    {heure ? new Date(heure).toLocaleString('fr-FR') : 'Heure inconnue'}
                    {p.source_qr ? ` · station ${p.source_qr}` : ''}
                    {p.score != null ? ` · score ${p.score}` : ''}
                    {p.completed === false ? ' · non terminée' : ''}
                  </div>
                  {reponses && (
                    <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>
                      Réponses bonus : {Object.entries(reponses).map(([k, v]) => `${k}=${String(v)}`).join(', ')}
                    </div>
                  )}
                </div>
              )
            })}
          </>
        )}

        {drawer.tab === 'lots' && (
          <>
            {/* Distinct de l onglet « Lots gagnés » (table `tirages`, tirage
                au sort) -- celui-ci lit l ancienne attribution directe sur
                la table `lots` (champ assigne_a). Deux sources differentes,
                legende ajoutee pour ne pas croire a un bug si les comptes
                ne correspondent pas (audit UX du 20/10). */}
            <SectionHeader>{joueurLots.length} lot{joueurLots.length > 1 ? 's' : ''} attribué{joueurLots.length > 1 ? 's' : ''} directement</SectionHeader>
            <div style={{ fontSize: 11, color: 'var(--sa-muted)', marginBottom: 8 }}>
              Attribution manuelle sur un lot (hors tirage au sort) — voir aussi l&apos;onglet « Lots gagnés » pour les gains par tirage.
            </div>
            {joueurLots.length === 0 && <div className="sa-empty-inline">Aucun lot gagné</div>}
            {joueurLots.map(l => (
              <div key={l.id} className="sa-list-item">
                <span style={{ display: 'inline-flex' }}><Ico k="gift" size={20} /></span>
                <div>{l.titre || l.nom} — {l.valeur} €</div>
              </div>
            ))}
          </>
        )}

        {drawer.tab === 'gagne' && (
          <>
            <SectionHeader>{tirages.length} lot{tirages.length > 1 ? 's' : ''} gagné{tirages.length > 1 ? 's' : ''} par tirage</SectionHeader>
            {tirages.length === 0 && <div className="sa-empty-inline">Aucun lot gagné par tirage (table tirages)</div>}
            {tirages.map(t => {
              const partenaire = t.partenaire_id ? t.partenaire_id.replace(/^pt-/, '') : operationNom(t)
              const date = t.created_at ? new Date(t.created_at).toLocaleDateString('fr-FR') : '—'
              const lien = t.retrait_token ? `/nds/billets-partenaires.html?t=${t.retrait_token}` : null
              const annule = t.statut === 'annule'
              const etat = etatTirage(t)
              return (
                <div key={t.id} className="sa-list-item" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex' }}><Ico k="ticket" size={20} /></span>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <div style={{ fontWeight: 700 }}>{t.lot_nom ?? 'Lot'}</div>
                    {/* Indicateur de l operation -- un meme joueur peut avoir
                        joue a plusieurs operations au fil du temps. */}
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#3B5CC4' }}>{operationNom(t)}</div>
                    <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>chez {partenaire} · {date}</div>
                    {lien && <a href={lien} target="_blank" rel="noreferrer" style={{ fontSize: 11 }}>Voir le billet →</a>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {/* Meme etat a 3 valeurs et memes libelles que partout
                        ailleurs (lib/operations.ts) -- avant, cet onglet
                        reduisait a 2 etats et perdait « à appeler » (audit
                        UX du 20/10). */}
                    <span className={`sa-chip${etat === 'retire' ? '' : ' live'}`}>{LIBELLE_ETAT_TIRAGE[etat]}</span>
                    {!annule && etat === 'confirme' && (
                      <button style={btn} onClick={() => {
                        const u = lienRelanceJoueur(t, 'relance')
                        if (u) window.open(u, '_blank', 'noopener')
                        marquerRelance(Number(t.id))
                      }}><Ico k="bell" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{t.relance_envoyee_at ? 'Relancer à nouveau' : 'Relancer'}</button>
                    )}
                    {!annule && etat === 'retire' && (
                      <button style={btn} onClick={() => { const u = lienRelanceJoueur(t, 'merci'); if (u) window.open(u, '_blank', 'noopener') }}><Ico k="handshake" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Remercier</button>
                    )}
                  </div>
                </div>
              )
            })}
          </>
        )}

        {drawer.tab === 'se' && (
          <>
            <SectionHeader>{seTickets.length} ticket{seTickets.length > 1 ? 's' : ''} Super Event</SectionHeader>
            {ticketsByEvent.length === 0 && <div className="sa-empty-inline">Aucun ticket Super Event</div>}
            {ticketsByEvent.map(([eid, n]) => {
              const ev = events.find(e => e.id === eid)
              return (
                <div key={eid} className="sa-list-item">
                  <span style={{ display: 'inline-flex' }}><Ico k="ticket" size={20} /></span>
                  <div style={{ flex: 1 }}>{ev?.nom ?? eid}</div>
                  <strong>{n}</strong>
                </div>
              )
            })}

            <SectionHeader>{seGains.length} gain{seGains.length > 1 ? 's' : ''} immédiat{seGains.length > 1 ? 's' : ''}</SectionHeader>
            {seGains.length === 0 && <div className="sa-empty-inline">Aucun gain immédiat</div>}
            {seGains.map(g => (
              <div key={g.id} className="sa-list-item">
                <span style={{ display: 'inline-flex' }}><Ico k="gift" size={20} /></span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{g.libelle ?? 'Lot'}</div>
                  {g.code && <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>{g.code}</div>}
                </div>
                {g.utilise
                  ? <span className="sa-chip">Utilisé</span>
                  : <span className="sa-chip live">À récupérer</span>}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="sa-drawer-footer">
        {edit ? (
          <>
            <button className="sa-btn danger-ghost" onClick={del}><Ico k="trash" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Supprimer</button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="sa-btn" onClick={() => setEdit(false)}>Annuler</button>
              <button className="sa-btn primary" onClick={save} disabled={saving}>
                {saving ? 'Enregistrement…' : '✓ Enregistrer'}
              </button>
            </div>
          </>
        ) : (
          <>
            <button className="sa-btn danger-ghost" onClick={del}><Ico k="trash" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Supprimer</button>
            <button className="sa-btn primary" onClick={enterEdit}><Ico k="edit" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Éditer</button>
          </>
        )}
      </div>
    </>
  )
}
