'use client'

/**
 * Super Events — liste et duplication.
 * Repond au besoin produit : ce qui a ete fabrique pour une edition doit se
 * rejouer sur la suivante sans tout refaire.
 *
 * La duplication ne copie QUE la structure. Les gagnants, joueurs et stock
 * consomme appartiennent a une edition et ne sont jamais repris.
 */
import { useEffect, useState, useMemo, useRef } from 'react'
import { superEventsReels, GABARIT_SE_ID } from '@/lib/operations'
import { useDashboard } from '@/contexts/DashboardContext'
import { supabase } from '@/lib/supabase'
import { PageHeader, SectionHeader, EmptyState, StatusChip } from '@/components/dashboard/DashboardUI'
import { Ico } from '@/lib/proicons'
import LogoSuperEvent from '@/components/dashboard/LogoSuperEvent'
import {
  fetchSuperEvents, dupliquerSuperEvent, slugSuperEvent,
  type SuperEvent, type ResultatDuplication,
} from '@/lib/nds'

/* Le statut en base n est pas remis a jour a la fin d une edition :
   on le deduit des dates, comme pour les events. */
function statutReel(se: SuperEvent): 'passe' | 'en_cours' | 'a_venir' {
  if (!se.date_d) return (se.status as 'a_venir') ?? 'a_venir'
  const j = new Date(); j.setHours(0, 0, 0, 0)
  const d = new Date(se.date_d); d.setHours(0, 0, 0, 0)
  const f = new Date(se.date_f ?? se.date_d); f.setHours(23, 59, 59, 999)
  if (f < j) return 'passe'
  if (d > j) return 'a_venir'
  return 'en_cours'
}
const libStatut = { passe: 'Terminé', en_cours: 'En cours', a_venir: 'À venir' } as const

/* Le kanban filtrait sur e.status brut (colonnes live/upcoming/past) sans jamais
   prevoir le statut 'archived' -- deja identifie et corrige le 28/07 sur /pro/events
   (meme logique reprise ici a l identique) : 'archived' fait foi quand il est present,
   sinon on classe par dates. Consequence avant ce fix : les stations archivees
   (ex. 3 sur se-nds-2026 : Brigade Verte, Les Caisses, Le Bar) ne matchaient aucune
   des 3 colonnes et disparaissaient silencieusement du kanban. */
type EtatStation = 'live' | 'upcoming' | 'past' | 'archive'
function etatStation(e: { status?: string | null; date_d?: string | null; date_f?: string | null }): EtatStation {
  if (String(e.status) === 'archived') return 'archive'
  if (!e.date_d) return 'upcoming'
  const j = new Date(); j.setHours(0, 0, 0, 0)
  const d = new Date(e.date_d); d.setHours(0, 0, 0, 0)
  const f = new Date(e.date_f ?? e.date_d); f.setHours(23, 59, 59, 999)
  if (f < j) return 'past'
  if (d > j) return 'upcoming'
  return 'live'
}

export default function Page() {
  const { events, pros, openDrawer } = useDashboard()
  const [liste, setListe] = useState<SuperEvent[] | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [source, setSource] = useState<SuperEvent | null>(null)
  const [nom, setNom] = useState('')
  const [dateD, setDateD] = useState('')
  const [dateF, setDateF] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [res, setRes] = useState<ResultatDuplication | null>(null)

  const charger = () => fetchSuperEvents({ avecGabarit: true }).then(setListe)
  useEffect(() => { charger() }, [])

  const nouvelId = slugSuperEvent(nom)

  async function onDupliquer() {
    if (!source || !nouvelId) return
    setEnCours(true); setRes(null)
    const r = await dupliquerSuperEvent({
      source: source.id, nouveauId: nouvelId, nouveauNom: nom.trim(),
      dateD: dateD || null, dateF: dateF || null,
    })
    setRes(r); setEnCours(false)
    if (r.ok) { setNom(''); setDateD(''); setDateF(''); setSource(null); charger() }
  }

  /* Vue demandee par Romain : les super events groupes par statut reel
     (En cours / A venir / Termine), pas une liste plate ou tout se ressemble. */
  const parStatut = useMemo(() => {
    const g: Record<'en_cours' | 'a_venir' | 'passe', SuperEvent[]> = { en_cours: [], a_venir: [], passe: [] }
    /* Le gabarit est propose comme modele (bouton ci-dessous), jamais range
       parmi les operations : il s affichait « Termine, 22 stations ». */
    superEventsReels(liste).forEach(se => g[statutReel(se)].push(se))
    return g
  }, [liste])
  const master = (liste ?? []).find(s => s.id === GABARIT_SE_ID) ?? null

  /* Telephone : les trois colonnes sont un carrousel. Il s ouvre sur la premiere colonne qui contient
     un super event, au lieu d une colonne « En cours » vide. */
  const grille = useRef<HTMLDivElement | null>(null)
  const premiereColonne = (['en_cours', 'a_venir', 'passe'] as const).findIndex(c => parStatut[c].length > 0)
  useEffect(() => {
    const g = grille.current
    if (!g || premiereColonne <= 0 || g.scrollWidth <= g.clientWidth + 4) return
    const col = g.children[premiereColonne] as HTMLElement | undefined
    if (col) g.scrollLeft = col.offsetLeft - g.offsetLeft
  }, [premiereColonne, liste])

  const accesRapides = (seId: string): { icone: string; label: string; href: string }[] => [
    /* LES CINQ LIENS OUVRAIENT LES PAGES GLOBALES (constate le 14/09) : depuis
       la carte des Nuits du Sud, « Pros » affichait les 16 pros du compte, dont
       la Croix Rouge qui n a jamais participe au festival. Le super event de la
       carte n etait transmis nulle part.
       Ils portent desormais ?se=<id>, et les pages destinataires filtrent
       dessus. */
    { icone: 'building', label: 'Pros', href: `/dashboard/pros?se=${encodeURIComponent(seId)}` },
    { icone: 'handshake', label: 'Partenaires', href: `/dashboard/partenaires?se=${encodeURIComponent(seId)}` },
    { icone: 'users', label: 'Joueurs', href: `/dashboard/joueurs?se=${encodeURIComponent(seId)}` },
    { icone: 'gift', label: 'Lots', href: `/dashboard/nds-lots?se=${encodeURIComponent(seId)}` },
    { icone: 'star', label: 'Gagnants', href: `/dashboard/gagnants?se=${encodeURIComponent(seId)}` },
  ]

  return (
    <div className="sa-content">
      {/* Super Event = orange : les boutons principaux de cette page ne sont pas bleus. */}
      <div className="sa-page" style={{ ['--sa-accent' as string]: '#C2410C', ['--sa-accent-dark' as string]: '#9A3412' } as React.CSSProperties}>
        <PageHeader title="Super Events" subtitle="Éditions et duplication de structure" />

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
          {master && (
            <button
              className="sa-btn primary"
              onClick={() => { setSource(master); setNom(''); setRes(null) }}
            >
              <Ico k="sparkle" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Nouveau Super Event depuis le template
            </button>
          )}
          {/* La creation DE ZERO, distincte de la duplication ci-contre : on choisit
              les pros et leurs jeux au lieu de rejouer une structure existante. */}
          <a href="/dashboard/wizard-super-event" className="sa-btn primary"><Ico k="plus" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Créer un super event</a>
          {/* Cote pro, « participer a un super event » passe par /pro/rejoindre :
              les demandes atterrissent ici, c est la meme porte vue du SA. */}
          <a href="/dashboard/demandes-rattachement" className="sa-btn"><Ico k="handshake" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Demandes de participation</a>
        </div>

        {liste === null && <div className="sa-muted" style={{ fontSize: 13 }}>Chargement…</div>}
        {liste !== null && superEventsReels(liste).length === 0 && <EmptyState title="Aucun super event" />}

        {liste !== null && liste.length > 0 && (
          <div ref={grille} className="sa-cols3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
            {([['en_cours', 'En cours', 'Aucun super event en cours'], ['a_venir', 'À venir', 'Aucun super event à venir'], ['passe', 'Terminé', 'Aucun super event terminé']] as const).map(([cle, titreCol, vide]) => (
              <div key={cle} data-colonne={cle} style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--sa-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                  {titreCol} ({parStatut[cle].length})
                </div>
                {parStatut[cle].length === 0 && <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>{vide}</div>}
                {parStatut[cle].map(se => {
                  const st = statutReel(se)
                  const seEvents = events.filter(e => e.super_event_id === se.id)
                  /* L organisateur est le pro porte par le super event (super_events.pro_id) : aucun
                     identifiant de pro n est ecrit ici. */
                  const orga = se.pro_id ? pros.find(p => p.id === se.pro_id) : undefined
                  /* « Vue pro » : l organisateur, sinon le pro d une station. */
                  const proVue = se.pro_id ?? seEvents.find(e => e.pro_id)?.pro_id ?? null
                  const colonnes: { cle: EtatStation; titre: string }[] = [
                    { cle: 'live', titre: 'En cours' },
                    { cle: 'upcoming', titre: 'À venir' },
                    { cle: 'past', titre: 'Passées' },
                    { cle: 'archive', titre: 'Archivées' },
                  ]
                  return (
                    <div key={se.id} data-vignette-se={se.id} className="sa-kb-vignette" style={{ cursor: 'default', marginBottom: 12, minWidth: 0, boxSizing: 'border-box' }}>
                      <div className="sa-kb-ligne">
                        <LogoSuperEvent se={se} taille={26} />
                        <span className="sa-kb-nom">{se.nom}</span>
                        <span className="sa-kb-date">
                          {se.date_d ?? '—'}{se.date_f ? ` → ${se.date_f}` : ''}
                        </span>
                      </div>
                      <div className="sa-kb-sub">
                        {seEvents.length} station{seEvents.length > 1 ? 's' : ''} · {libStatut[st]}
                        {se.status === 'pending' && ' · À valider'}
                      </div>

                      {/* Referentiel 32 : un super event cree par un pro attend la
                          validation du SA avant d etre ouvert aux commerces. */}
                      {se.status === 'pending' && (
                        <div className="sa-alert warn" style={{ fontSize: 12, marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          Créé par un pro — fermé aux inscriptions tant qu’il n’est pas validé.
                          <button className="sa-btn sm primary" onClick={async () => {
                            const { error } = await supabase.from('super_events').update({ status: 'upcoming' }).eq('id', se.id)
                            if (error) alert('Validation impossible.'); else charger()
                          }}>Valider et ouvrir</button>
                        </div>
                      )}
                      {orga && (
                        <div
                          onClick={() => openDrawer('pro', orga.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, padding: '6px 10px', background: 'var(--sa-subtle)', borderRadius: 8, cursor: 'pointer', maxWidth: '100%', width: 'fit-content', boxSizing: 'border-box' }}
                        >
                          <Ico k="building" size={13} />
                          <span style={{ fontSize: 11.5, fontWeight: 700 }}>{orga.nom}</span>
                          <span className="sa-muted" style={{ fontSize: 10.5 }}>· fiche complète →</span>
                        </div>
                      )}

                      {/* Option B (validee par Romain le 28/10) : les raccourcis
                          restent visibles sans ouvrir la fiche, en chips plutot
                          qu en gros boutons pleine largeur. */}
                      <div className="sa-kb-chips">
                        {accesRapides(se.id).map(a => (
                          <a key={a.label} href={a.href} className="sa-kb-chip">
                            <Ico k={a.icone} size={12} style={{ marginRight: 4, verticalAlign: -2 }} />{a.label}
                          </a>
                        ))}
                        <button className="sa-kb-chip muted"
                          onClick={() => { setSource(se); setNom(''); setRes(null) }}>
                          <Ico k="copy" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Dupliquer
                        </button>
                      </div>

                      <div data-actions-se style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                        <button
                          className="sa-btn sm primary"
                          onClick={() => openDrawer('superevent', se.id)}
                        >
                          <Ico k="file" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Ouvrir la fiche
                        </button>
                        <a href={`/se/${encodeURIComponent(se.id)}`} target="_blank" rel="noreferrer" className="sa-btn sm" style={{ textDecoration: 'none' }}>
                          <Ico k="users" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Vue participant
                        </a>
                        {proVue && (
                          <a href={`/pro/super?pro=${encodeURIComponent(proVue)}&se=${encodeURIComponent(se.id)}`} target="_blank" rel="noreferrer" className="sa-btn sm" style={{ textDecoration: 'none' }}>
                            <Ico k="building" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Vue pro
                          </a>
                        )}
                        <a href={`/dashboard/nds-carte?se=${encodeURIComponent(se.id)}`} target="_blank" rel="noreferrer" className="sa-btn sm" style={{ textDecoration: 'none' }}>
                          <Ico k="pin" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Carte
                        </a>
                        <a href={`/dashboard/operations/${se.id}`} className="sa-btn sm" style={{ textDecoration: 'none' }}>
                          <Ico k="chart" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Fiche complète
                        </a>
                        <button className="sa-btn sm" onClick={() => setOuvert(ouvert === se.id ? null : se.id)}>
                          {ouvert === se.id ? 'Masquer' : <><Ico k="pin" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Stations</>}
                        </button>
                      </div>

                      {ouvert === se.id && (
                        <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--sa-border)' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                            {colonnes.map(col => {
                              const cardsCol = seEvents.filter(e => etatStation(e) === col.cle)
                              return (
                                <div key={col.cle}>
                                  <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--sa-muted)', marginBottom: 6 }}>{col.titre} ({cardsCol.length})</div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                    {cardsCol.length === 0 && <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>—</div>}
                                    {cardsCol.map(ev => {
                                      const pro = pros.find(p => p.id === ev.pro_id)
                                      return (
                                        <div
                                          key={ev.id}
                                          onClick={() => openDrawer('event', ev.id)}
                                          style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 8, padding: '7px 9px', cursor: 'pointer' }}
                                        >
                                          <div style={{ fontWeight: 700, fontSize: 12 }}>{ev.nom}</div>
                                          <div style={{ fontSize: 10, color: 'var(--sa-muted)' }}>
                                            {ev.pro_id && ev.pro_id === se.pro_id ? 'Organisateur' : (pro?.nom ?? 'Partenaire')} · {ev.participants ?? 0} <Ico k="users" size={11} style={{ verticalAlign: -2 }} />
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                          <a
                            href="/dashboard/wizard-event"
                            target="_blank" rel="noreferrer"
                            style={{ display: 'block', textAlign: 'center', marginTop: 10, padding: '8px', border: '1px dashed var(--sa-border)', borderRadius: 8, fontSize: 11.5, fontWeight: 700, color: 'var(--sa-accent)', textDecoration: 'none' }}
                          >
                            + Ajouter une station
                          </a>
                          <div style={{ fontSize: 10, color: 'var(--sa-muted)', marginTop: 4, textAlign: 'center' }}>
                            Créée hors de ce Super Event — à rattacher ensuite via sa fiche → Éditer → Super Event.
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        )}

        {source && (
          <>
            <SectionHeader>Dupliquer « {source.nom} »</SectionHeader>
            <div style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 14, padding: 18 }}>
              <div className="sa-alert info" style={{ marginBottom: 14, fontSize: 12.5 }}>
                Seule la <b>structure</b> est copiée : paramètres, stations de jeu, thème, sondage.
                Les joueurs, tirages, gagnants et stock consommé <b>ne sont jamais repris</b> —
                la nouvelle édition repart à zéro.
              </div>

              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Nom de la nouvelle édition</label>
              <input value={nom} onChange={e => setNom(e.target.value)} placeholder="Jazz à Nice 2027"
                style={{ width: '100%', padding: '10px 12px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 14, marginBottom: 4 }} />
              {nouvelId && <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 11.5, color: 'var(--sa-muted)', marginBottom: 12 }}>Identifiant : {nouvelId}</div>}

              <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Début</label>
                  <input type="date" value={dateD} onChange={e => setDateD(e.target.value)}
                    style={{ width: '100%', padding: '9px 11px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 13.5 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>Fin</label>
                  <input type="date" value={dateF} onChange={e => setDateF(e.target.value)}
                    style={{ width: '100%', padding: '9px 11px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 13.5 }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="sa-btn primary" disabled={!nouvelId || enCours} onClick={onDupliquer}>
                  {enCours ? 'Duplication…' : 'Dupliquer la structure'}
                </button>
                <button className="sa-btn" onClick={() => { setSource(null); setRes(null) }}>Annuler</button>
              </div>
            </div>
          </>
        )}

        {res && (
          <div className={`sa-alert ${res.ok ? 'info' : 'warn'}`} style={{ marginTop: 14, fontSize: 13 }}>
            {res.ok ? (
              <>
                <Ico k="check" size={13} style={{ marginRight: 4, verticalAlign: -2 }} /><b>{res.super_event}</b> créé — {res.events_dupliques} station{(res.events_dupliques ?? 0) > 1 ? 's' : ''} sur {res.events_source} dupliquée{(res.events_dupliques ?? 0) > 1 ? 's' : ''},
                {' '}{res.partenaires_reutilisables} partenaire{(res.partenaires_reutilisables ?? 0) > 1 ? 's' : ''} réutilisable{(res.partenaires_reutilisables ?? 0) > 1 ? 's' : ''}.
                {!!res.events_hors_convention && <> <Ico k="warning" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{res.events_hors_convention} animation(s) hors convention de nommage, non dupliqué(s).</>}
                <br /><span style={{ fontSize: 12, opacity: .8 }}>{res.note}</span>
              </>
            ) : <><Ico k="warning" size={13} style={{ marginRight: 4, verticalAlign: -2 }} />Duplication impossible : {res.raison}</>}
          </div>
        )}
      </div>
    </div>
  )
}
