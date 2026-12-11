'use client'

/**
 * Animations (ex-"Events") — reorganise en kanban par pro, demande explicite
 * de Romain (25/08) : la liste plate groupee uniquement par statut etait
 * illisible (stations NDS et animations boutique melangees sans reperes).
 *
 * REGLE CONFIRMEE avec Romain (25/08, apres clarification explicite -- "ce
 * qui est bon dans Super Event n'existe pas dans Anim, point") : EXCLUSIVITE
 * STRICTE A L'AFFICHAGE. Un event rattache a un super event (super_event_id
 * non nul, ex. toutes les stations NDS 2026) n'apparait JAMAIS ici, seulement
 * dans /dashboard/super-events. Seuls les events SANS super_event_id (ex.
 * "Fetes de Paques 2026", animations boutique hors festival) apparaissent
 * dans cette page. La donnee en base reste inchangee (pro_id + super_event_id
 * peuvent toujours coexister sur un event) -- seul le FILTRE D'AFFICHAGE de
 * cette page applique l'exclusivite, pas une contrainte structurelle.
 */
import { usePartiesReelles, JouerDemo } from '@/components/dashboard/AccesSuperAdmin'
import { useState, useMemo, useEffect } from 'react'
import { fetchSuperEvents } from '@/lib/nds'
import Link from 'next/link'
import { useDashboard } from '@/contexts/DashboardContext'
import { operationsReelles } from '@/lib/operations'
import { PageHeader, SearchBar, EmptyState } from '@/components/dashboard/DashboardUI'
import ParcoursMobil from '@/components/pro/ParcoursMobil'
import { Ico } from '@/lib/proicons'
import { ACCENT_ANIM } from '@/lib/charte'
import { OngletsKanban, useOngletKanban, ChiffresCarte, type ColonneKanban } from '@/components/dashboard/KanbanOnglets'
import type { FlowinEvent } from '@/lib/types'
import { CarteTel, COULEUR, TEINTE_ANIM, useTelephone, type ActionTel } from '@/components/dashboard/SaMobile'

type EtatAnim = 'live' | 'upcoming' | 'past' | 'archived'
const COLONNES: { cle: EtatAnim; titre: string }[] = [
  { cle: 'live', titre: 'Active' },
  { cle: 'upcoming', titre: 'À venir' },
  { cle: 'past', titre: 'Passée' },
  { cle: 'archived', titre: 'Archivée' },
]

export default function Page() {
  const { events, pros, openDrawer, openDrawerEdit } = useDashboard()
  const [search, setSearch] = useState('')
  const [ouvert, setOuvert] = useState<string | null>(null)
  /* Téléphone (11/12) : cartes au vocabulaire de l'espace pro, autres actions dans une feuille du bas. */
  const tel = useTelephone()
  const [onglet, setOnglet] = useState<'kanban' | 'parcours'>('kanban')
  const [supersNoms, setSupersNoms] = useState<Record<string, string>>({})
  useEffect(() => { fetchSuperEvents().then(l => { const m: Record<string, string> = {}; (l ?? []).forEach(x => { m[x.id] = x.nom }); setSupersNoms(m) }) }, [])

  const evsParcours = useMemo(() => {
    const reels = operationsReelles(events).filter(e => e.module && e.super_event_id)
    const parPro = new Map<string, typeof reels[number]>()
    for (const e of reels) {
      const cle = e.pro_id ?? e.id
      const actuel = parPro.get(cle)
      if (!actuel || (e.status === 'live' && actuel.status !== 'live')) parPro.set(cle, e)
    }
    return Array.from(parPro.values())
      .map(e => ({ id: e.id, module: e.module, nom: pros.find(p => p.id === e.pro_id)?.nom ?? e.nom, super_event_id: e.super_event_id }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [events, pros])

  /* Cette page groupe PAR PRO : un event sans pro_id (ex. la demo B2B "Découvrez
     Flowin", sans pro rattache) n'a pas sa place ici -- il faisait apparaitre une
     fausse carte "-" avant ce fix. Meme regle qu'avant pour les super events. */
  const base = useMemo(() =>
    operationsReelles(events).filter((e: FlowinEvent & Record<string, unknown>) => !e.super_event_id && !!e.pro_id && String(e.status) !== 'archived'),
  [events])

  /* Vraies parties par animation : events.participants n'est pas tenu à jour (0 affiché à tort). */
  const parties = usePartiesReelles(base.map(e => String(e.id)))

  const list = useMemo(() => {
    if (!search.trim()) return base
    const q = search.toLowerCase()
    return base.filter((item: FlowinEvent) => ((item as any).nom ?? '').toLowerCase().includes(q))
  }, [base, search])

  /* Groupement par pro (vignette), animations de chaque pro triees par statut
     a l'interieur -- meme pattern que /dashboard/super-events (carte depliable
     -> mini-kanban), pour rester coherent avec ce qui existe deja. */
  const parPro = useMemo(() => {
    const g = new Map<string, (FlowinEvent & Record<string, unknown>)[]>()
    for (const ev of list as (FlowinEvent & Record<string, unknown>)[]) {
      const pid = String(ev.pro_id ?? '—')
      if (!g.has(pid)) g.set(pid, [])
      g.get(pid)!.push(ev)
    }
    return Array.from(g.entries())
      .map(([pid, animations]) => ({ pro: pros.find(p => p.id === pid), pid, animations }))
      .sort((a, b) => b.animations.length - a.animations.length)
  }, [list, pros])

  /* Statut global d'un pro (pour le classer en colonne, meme principe que
     statutReel() sur /dashboard/super-events) : en_cours si au moins une
     animation live, sinon a_venir si au moins une upcoming, sinon passe. */
  type ColPro = 'en_cours' | 'a_venir' | 'passe'
  const statutPro = (animations: (FlowinEvent & Record<string, unknown>)[]): ColPro => {
    if (animations.some(a => a.status === 'live')) return 'en_cours'
    if (animations.some(a => a.status === 'upcoming')) return 'a_venir'
    return 'passe'
  }

  const parStatutCol = useMemo(() => {
    const g: Record<ColPro, typeof parPro> = { en_cours: [], a_venir: [], passe: [] }
    for (const item of parPro) g[statutPro(item.animations)].push(item)
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parPro])

  /* Telephone (11/12) : trois onglets et une liste verticale de cartes, comme sur Super Events. */
  const colonnesKan: ColonneKanban<ColPro>[] = [
    { cle: 'en_cours', titre: 'En cours', n: parStatutCol.en_cours.length },
    { cle: 'a_venir', titre: 'À venir', n: parStatutCol.a_venir.length },
    { cle: 'passe', titre: 'Terminé', n: parStatutCol.passe.length },
  ]
  const [ongletKan, setOngletKan] = useOngletKanban(colonnesKan)

  /* Memes acces rapides que sur /dashboard/super-events, meme carte -- Romain
     demande explicitement la meme presentation. "Pros" retire ici (on est
     deja sur une vue par pro, redondant). */
  /* REGRESSION 10/11 (Romain : « aucun ne fonctionnent ») : les chips ouvraient
     les pages GLOBALES, sans rapport avec le pro de la carte. Elles ouvrent
     desormais la fiche du pro sur l onglet correspondant (donnees filtrees sur
     ce pro). Le lien vers la page globale reste en repli si le pro est inconnu. */
  const accesRapides: { icone: string; label: string; href: string; onglet: string }[] = [
    { icone: 'handshake', label: 'Partenaires', href: '/dashboard/partenaires', onglet: 'infos' },
    { icone: 'users', label: 'Joueurs', href: '/dashboard/joueurs', onglet: 'crm' },
    { icone: 'gift', label: 'Lots', href: '/dashboard/nds-lots', onglet: 'c-lots' },
    { icone: 'star', label: 'Gagnants', href: '/dashboard/gagnants', onglet: 'c-gagnants' },
  ]
  /* Stations de super event du pro (points de jeu / QR de suivi, PAS des
     animations) : groupees sous leur super event, gabarit exclu. */
  const stationsParSe = (pid: string) => {
    const m = new Map<string, number>()
    for (const e of operationsReelles(events)) if (e.pro_id === pid && e.super_event_id && String(e.status) !== 'archived') m.set(e.super_event_id, (m.get(e.super_event_id) ?? 0) + 1)
    return Array.from(m.entries()).map(([se, n]) => ({ se, n, nom: supersNoms[se] ?? se }))
  }

  return (
    <div className="sa-content sa-hero-page">
      <div className="sa-page sa-hero-tel">
        <PageHeader
          title="Animations"
          subtitle={`${list.length} animation${list.length > 1 ? 's' : ''} · ${parPro.length} pro${parPro.length > 1 ? 's' : ''}${tel ? ' · hors super events' : ' — hors super events (voir Super Events pour les stations NDS)'}`}
          actions={
            <>
              <Link href="/dashboard/wizard-event" className="sa-btn primary sm"><Ico k="plus" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Nouvelle animation</Link>
              {/* L autre porte d entree : un pro qui demande a participer depuis /pro/rejoindre. */}
              <Link href="/dashboard/demandes-rattachement" className="sa-btn sm"><Ico k="handshake" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Demandes de participation</Link>
            </>
          }
        />

        <div className="sa-kan-zone" style={{ paddingTop: 14 }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button className={`sa-btn sm${onglet === 'kanban' ? ' primary' : ''}`} onClick={() => setOnglet('kanban')}><Ico k="list" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Kanban</button>
          <button className={`sa-btn sm${onglet === 'parcours' ? ' primary' : ''}`} onClick={() => setOnglet('parcours')}><Ico k="phone" size={12} style={{ marginRight: 5, verticalAlign: -2 }} />Parcours mobil</button>
        </div>

        {onglet === 'parcours' && (
          <ParcoursMobil events={evsParcours} showTitle={false} />
        )}

        {onglet === 'kanban' && (<>
        <div className="sa-kan-recherche" style={{ marginBottom: 14 }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Rechercher…" />
        </div>

        {list.length === 0 && <EmptyState title="Aucun résultat" />}

        {list.length > 0 && (
          <>
          <OngletsKanban colonnes={colonnesKan} actif={ongletKan} onChange={setOngletKan} />
          <div className="sa-kan">
            {([['en_cours', 'En cours', 'Aucune animation en cours'], ['a_venir', 'À venir', 'Aucune animation à venir'], ['passe', 'Terminé', 'Aucune animation terminée']] as const).map(([cle, titreCol, vide]) => (
              <div key={cle} data-colonne={cle} {...(ongletKan === cle ? { 'data-actif': '' } : {})}>
                <div className="sa-kan-titre">
                  {titreCol} ({parStatutCol[cle].length})
                </div>
                {parStatutCol[cle].length === 0 && <div className="sa-kan-vide">{vide}</div>}
                {parStatutCol[cle].map(({ pro, pid, animations }) => {
                  const parStatut = (statut: EtatAnim) => animations.filter(a => String(a.status ?? 'past') === statut)
                  const enCours = parStatut('live').length
                  /* Parties reelles de toutes les animations du pro ; rien si le compte n a pas pu etre lu. */
                  const nbParties = parties ? animations.reduce((t, a) => t + (parties.get(String(a.id)) ?? 0), 0) : null
                  const detail = ouvert === pid && (
                        <div className="sa-kc-detail">
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                            {COLONNES.map(col => {
                              const cardsCol = parStatut(col.cle)
                              return (
                                <div key={col.cle}>
                                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--sa-muted)', marginBottom: 6 }}>{col.titre} ({cardsCol.length})</div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                    {cardsCol.length === 0 && <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>—</div>}
                                    {cardsCol.map(ev => (
                                      <div
                                        key={String(ev.id)}
                                        onClick={() => openDrawer('event', String(ev.id))}
                                        style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', position: 'relative' }}
                                      >
                                        <div style={{ fontWeight: 700, fontSize: 14, paddingRight: 50, overflowWrap: 'anywhere' }}>{String(ev.nom ?? '—')}</div>
                                        {parties && <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}><Ico k="users" size={12} style={{ marginRight: 3, verticalAlign: -2 }} />{parties.get(String(ev.id)) ?? 0}</div>}
                                        <div style={{ marginTop: 6 }} onClick={e => e.stopPropagation()}>
                                          <JouerDemo stations={[{ id: String(ev.id), nom: String(ev.nom ?? ''), module: ev.module as string | null, cfg: ev.cfg }]} />
                                        </div>
                                        <button
                                          className="sa-btn icon sm"
                                          title="Éditer" aria-label="Éditer"
                                          onClick={e => { e.stopPropagation(); openDrawerEdit('event', String(ev.id)) }}
                                          style={{ position: 'absolute', top: 5, right: 5 }}
                                        ><Ico k="edit" size={12} /></button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                  )
                  if (tel) {
                    const acces: ActionTel[] = accesRapides.map(a => {
                      const base = { cle: a.label.toLowerCase(), icone: a.icone, label: a.label }
                      if (!pro) return { ...base, href: a.href }
                      return { ...base, onClick: () => { if (a.label === 'Partenaires' && pro.partenaire_id) openDrawer('partenaire', String(pro.partenaire_id), 'infos'); else openDrawer('pro', pid, a.onglet) } }
                    })
                    const un = (c: string) => acces.filter(a => a.cle === c)
                    return (
                      <CarteTel key={pid} attributs={{ 'data-vignette-pro': pid }} teinte={TEINTE_ANIM} titrePlus={pro?.nom ?? pid}
                        visuel={<span style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: `${ACCENT_ANIM}14`, color: ACCENT_ANIM, display: 'grid', placeItems: 'center' }}><Ico k="shop" size={22} /></span>}
                        nom={pro?.nom ?? pid} etats={enCours > 0 ? [{ lbl: `${enCours} en cours`, ton: 'vert' }] : []}
                        chiffres={[
                          { n: animations.length, lbl: animations.length > 1 ? 'animations' : 'animation', icone: 'calendar', couleur: COULEUR.anim },
                          { n: enCours, lbl: 'en cours', icone: 'checkCircle', couleur: COULEUR.vert },
                          { n: nbParties, lbl: (nbParties ?? 0) > 1 ? 'parties' : 'partie', icone: 'game', couleur: COULEUR.ambre },
                        ]}
                        ouvrir={pro ? { label: 'Ouvrir', onClick: () => openDrawer('pro', pid) } : undefined}
                        rapides={[
                          { cle: 'animations', icone: 'calendar', label: ouvert === pid ? 'Masquer' : 'Animations', onClick: () => setOuvert(ouvert === pid ? null : pid) },
                          ...un('joueurs'), ...un('lots'),
                        ]}
                        plus={[
                          ...un('partenaires'), ...un('gagnants'),
                          ...stationsParSe(pid).map(x => ({ cle: 'se-' + x.se, icone: 'star', label: `${x.nom} · ${x.n} station${x.n > 1 ? 's' : ''}`, href: '/dashboard/super-events' })),
                        ]}
                        detail={detail} />
                    )
                  }
                  return (
                    <div key={pid} data-vignette-pro={pid} className="sa-kc">
                      <div className="sa-kc-tete">
                        <span className="sa-kb-pastille" style={{ width: 40, height: 40, background: `${ACCENT_ANIM}20`, color: ACCENT_ANIM }}>
                          <Ico k="shop" size={20} />
                        </span>
                        <div className="txt">
                          <div className="sa-kc-nom">{pro?.nom ?? pid}</div>
                          <div className="sa-kc-dates">{pid}</div>
                        </div>
                      </div>
                      {enCours > 0 && (
                        <div className="sa-kc-etats"><span className="sa-kc-etat" data-etat="en_cours">{enCours} en cours</span></div>
                      )}
                      {stationsParSe(pid).map(x => (
                        <div key={x.se} className="sa-kc-ligne" data-stations={x.se}>
                          <a href={`/dashboard/super-events`}>{x.nom} · {x.n} station{x.n > 1 ? 's' : ''} (points de jeu)</a>
                        </div>
                      ))}

                      <ChiffresCarte chiffres={[
                        { n: animations.length, lbl: animations.length > 1 ? 'animations' : 'animation' },
                        { n: enCours, lbl: 'en cours' },
                        { n: nbParties, lbl: (nbParties ?? 0) > 1 ? 'parties' : 'partie' },
                      ]} />

                      {pro && (
                        <button type="button" className="sa-kc-principal" data-ouvrir-fiche onClick={() => openDrawer('pro', pid)}>
                          <Ico k="file" size={17} />Ouvrir la fiche
                        </button>
                      )}

                      {/* Memes raccourcis qu avant (option B validee le 28/10), ranges en grille de deux colonnes. */}
                      <div className="sa-kc-actions">
                        {accesRapides.map(a => (
                          <a key={a.label} href={a.href} className="sa-kc-act" data-chip={a.label}
                            onClick={ev => {
                              if (!pro) return
                              ev.preventDefault()
                              if (a.label === 'Partenaires' && pro.partenaire_id) openDrawer('partenaire', String(pro.partenaire_id), 'infos')
                              else openDrawer('pro', pid, a.onglet)
                            }}>
                            <Ico k={a.icone} size={13} style={{ marginRight: 5 }} />{a.label}
                          </a>
                        ))}
                        <button type="button" className="sa-kc-act" aria-expanded={ouvert === pid} onClick={() => setOuvert(ouvert === pid ? null : pid)}>
                          <Ico k="pin" size={13} style={{ marginRight: 5 }} />{ouvert === pid ? 'Masquer' : `${animations.length} animation${animations.length > 1 ? 's' : ''}`}
                        </button>
                      </div>

                      {detail}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          </>
        )}
        </>)}
        </div>
      </div>
    </div>
  )
}
