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
import { PageHeader, SectionHeader, EmptyState } from '@/components/dashboard/DashboardUI'
import { OngletsKanban, useOngletKanban, periodeFr, ChiffresCarte, type ColonneKanban } from '@/components/dashboard/KanbanOnglets'
import { Ico } from '@/lib/proicons'
import LogoSuperEvent from '@/components/dashboard/LogoSuperEvent'
import { clesComptesSuperEvent } from '@/components/dashboard/TraficStation'
import { ActionsSuperEvent, usePartiesReelles } from '@/components/dashboard/AccesSuperAdmin'
import { CarteTel, FeuilleActions, Pilule, COULEUR, TEINTE_SUPER, accesSuperEvent, useTelephone, type ActionTel, type Etat } from '@/components/dashboard/SaMobile'
import {
  fetchSuperEvents, dupliquerSuperEvent, slugSuperEvent, fetchTracking,
  type SuperEvent, type ResultatDuplication, type TrackingTotaux,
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
  const { events, pros, partenaires, openDrawer } = useDashboard()
  const [liste, setListe] = useState<SuperEvent[] | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [source, setSource] = useState<SuperEvent | null>(null)
  const [nom, setNom] = useState('')
  const [dateD, setDateD] = useState('')
  const [dateF, setDateF] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [res, setRes] = useState<ResultatDuplication | null>(null)
  /* Téléphone (11/12) : cartes au vocabulaire de l'espace pro, autres actions dans une feuille du bas. */
  const tel = useTelephone()
  const [feuillePage, setFeuillePage] = useState(false)

  const charger = () => fetchSuperEvents({ avecGabarit: true }).then(setListe)
  useEffect(() => { charger() }, [])

  const nouvelId = slugSuperEvent(nom)

  /* Vraies parties des stations du super event déplié (events.participants est périmé). */
  const parties = usePartiesReelles(ouvert ? events.filter(e => e.super_event_id === ouvert).map(e => e.id) : [])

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

  /* Telephone (11/12) : trois onglets « En cours / A venir / Termine » et une liste verticale de cartes,
     a la place des colonnes a faire defiler de cote. L onglet ouvert est le premier non vide. */
  const colonnesKan: ColonneKanban<'en_cours' | 'a_venir' | 'passe'>[] = [
    { cle: 'en_cours', titre: 'En cours', n: parStatut.en_cours.length },
    { cle: 'a_venir', titre: 'À venir', n: parStatut.a_venir.length },
    { cle: 'passe', titre: 'Terminé', n: parStatut.passe.length },
  ]
  const [onglet, setOnglet] = useOngletKanban(colonnesKan)

  /* Joueurs reels par super event (RPC operation_stats, la meme que la fiche). Un compte illisible
     n est pas affiche : jamais de 0 a la place d un chiffre inconnu. */
  const cleStats = superEventsReels(liste).map(se => se.id + ':' + events.filter(e => e.super_event_id === se.id).map(e => e.id).join(',')).join('|')
  const [joueursSe, setJoueursSe] = useState<Record<string, number>>({})
  useEffect(() => {
    if (!cleStats) return
    let on = true
    cleStats.split('|').forEach(bloc => {
      const i = bloc.indexOf(':')
      const seId = bloc.slice(0, i)
      const ids = bloc.slice(i + 1).split(',').filter(Boolean)
      if (ids.length === 0) return
      supabase.rpc('operation_stats', { p_events: ids, p_se: seId }).then(r => {
        const n = r.error ? null : (r.data as { joueurs?: number } | null)?.joueurs
        if (on && typeof n === 'number') setJoueursSe(prev => ({ ...prev, [seId]: n }))
      })
    })
    return () => { on = false }
  }, [cleStats])

  /* Passages par super event (RPC station_tracking, la même que la fiche) : téléphone seulement, pour la
     tuile « passages » et la barre QR papier / digital. Illisible = rien d'affiché. */
  const cleTrafic = tel ? superEventsReels(liste).map(se => se.id).join('|') : ''
  const [traficSe, setTraficSe] = useState<Record<string, TrackingTotaux>>({})
  useEffect(() => {
    if (!cleTrafic) return
    let on = true
    cleTrafic.split('|').forEach(seId => {
      fetchTracking(seId, { tout: true }).then(t => { if (on && t && t.totaux) setTraficSe(prev => ({ ...prev, [seId]: t.totaux })) }).catch(() => {})
    })
    return () => { on = false }
  }, [cleTrafic])

  /* « Dupliquer » ouvre le formulaire en bas de page : on y amene l ecran (sur telephone il restait hors champ). */
  const formDup = useRef<HTMLDivElement | null>(null)
  useEffect(() => { if (source && formDup.current) formDup.current.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [source])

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
    <div className="sa-content sa-hero-page">
      {/* Super Event = orange : les boutons principaux de cette page ne sont pas bleus. */}
      <div className="sa-page se-liste sa-hero-tel" style={{ ['--sa-accent' as string]: '#C2410C', ['--sa-accent-dark' as string]: '#9A3412', ['--hero1' as string]: TEINTE_SUPER.c1, ['--hero2' as string]: TEINTE_SUPER.c2 } as React.CSSProperties}>
        <PageHeader title="Super Events" subtitle="Éditions et duplication de structure" />

        <div className="sa-kan-zone" style={{ paddingTop: 14 }}>
        {/* Téléphone : une seule action principale ; le modèle et les demandes sont derrière « Autres actions ». */}
        {tel && (
          <div data-actions-page-tel style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <Pilule href="/dashboard/wizard-super-event" teinte={TEINTE_SUPER} attribut="data-creer-se"><Ico k="plus" size={18} />Créer un super event</Pilule>
            <button type="button" data-plus-page aria-label="Autres actions" aria-haspopup="dialog" onClick={() => setFeuillePage(true)}
              style={{ flex: 'none', width: 52, height: 52, borderRadius: 26, border: '2px solid #F3D3BC', background: '#fff', color: TEINTE_SUPER.c1, display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}>
              <Ico k="more" size={22} />
            </button>
            {feuillePage && (
              <FeuilleActions titre="Super events" teinte={TEINTE_SUPER} fermer={() => setFeuillePage(false)} attribut="data-feuille-page" actions={[
                ...(master ? [{ cle: 'modele', icone: 'sparkle', label: 'Nouveau depuis le template', onClick: () => { setSource(master); setNom(''); setRes(null) } }] : []),
                { cle: 'demandes', icone: 'handshake', label: 'Demandes de participation', href: '/dashboard/demandes-rattachement' },
              ]} />
            )}
          </div>
        )}
        <div className="sa-kan-actions-page sa-bureau-seul" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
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

        {liste === null && <div className="sa-muted" style={{ fontSize: 14 }}>Chargement…</div>}
        {liste !== null && superEventsReels(liste).length === 0 && <EmptyState title="Aucun super event" />}

        {liste !== null && liste.length > 0 && (
          <>
          <OngletsKanban colonnes={colonnesKan} actif={onglet} onChange={setOnglet} />
          <div className="sa-kan">
            {([['en_cours', 'En cours', 'Aucun super event en cours'], ['a_venir', 'À venir', 'Aucun super event à venir'], ['passe', 'Terminé', 'Aucun super event terminé']] as const).map(([cle, titreCol, vide]) => (
              <div key={cle} data-colonne={cle} {...(onglet === cle ? { 'data-actif': '' } : {})}>
                <div className="sa-kan-titre">
                  {titreCol} ({parStatut[cle].length})
                </div>
                {parStatut[cle].length === 0 && <div className="sa-kan-vide">{vide}</div>}
                {parStatut[cle].map(se => {
                  const st = statutReel(se)
                  const seEvents = events.filter(e => e.super_event_id === se.id)
                  /* L organisateur est le pro porte par le super event (super_events.pro_id) : aucun
                     identifiant de pro n est ecrit ici. */
                  const orga = se.pro_id ? pros.find(p => p.id === se.pro_id) : undefined
                  /* « Vue pro » : l organisateur, sinon le pro d une station. */
                  const proVue = se.pro_id ?? seEvents.find(e => e.pro_id)?.pro_id ?? null
                  /* Comptes du super event, comme dans la fiche : organisateur, pros des stations, partenaires
                     rattaches (un commerce a la fois partenaire et pro ne compte qu une fois). */
                  const comptes = new Set<string>(clesComptesSuperEvent(se.id, se.pro_id, seEvents, partenaires, pros).map(c => c.cle))
                  const colonnes: { cle: EtatStation; titre: string }[] = [
                    { cle: 'live', titre: 'En cours' },
                    { cle: 'upcoming', titre: 'À venir' },
                    { cle: 'past', titre: 'Passées' },
                    { cle: 'archive', titre: 'Archivées' },
                  ]
                  const q = encodeURIComponent(se.id)
                  /* Referentiel 32 : un super event cree par un pro attend la
                     validation du SA avant d etre ouvert aux commerces. */
                  const alerteValidation = se.status === 'pending' && (

                        <div className="sa-alert warn" style={{ fontSize: 14, marginTop: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          Créé par un pro — fermé aux inscriptions tant qu’il n’est pas validé.
                          <button className="sa-btn sm primary" onClick={async () => {
                            const { error } = await supabase.from('super_events').update({ status: 'upcoming' }).eq('id', se.id)
                            if (error) alert('Validation impossible.'); else charger()
                          }}>Valider et ouvrir</button>
                        </div>
                  )
                  const detail = ouvert === se.id && (
                        <div className="sa-kc-detail">
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                            {colonnes.map(col => {
                              const cardsCol = seEvents.filter(e => etatStation(e) === col.cle)
                              return (
                                <div key={col.cle}>
                                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--sa-muted)', marginBottom: 6 }}>{col.titre} ({cardsCol.length})</div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {cardsCol.length === 0 && <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>—</div>}
                                    {cardsCol.map(ev => {
                                      const pro = pros.find(p => p.id === ev.pro_id)
                                      return (
                                        <div
                                          key={ev.id}
                                          role="button" tabIndex={0}
                                          onClick={() => openDrawer('event', ev.id, 'stats')}
                                          onKeyDown={e => { if (e.key === 'Enter') openDrawer('event', ev.id, 'stats') }}
                                          style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: '8px 10px', cursor: 'pointer', minHeight: 44, boxSizing: 'border-box' }}
                                        >
                                          <div style={{ fontWeight: 700, fontSize: 14, overflowWrap: 'anywhere' }}>{ev.nom}</div>
                                          <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>
                                            {ev.pro_id && ev.pro_id === se.pro_id ? 'Organisateur' : (pro?.nom ?? 'Partenaire')}{parties && <> · {parties.get(ev.id) ?? 0} <Ico k="users" size={11} style={{ verticalAlign: -2 }} /></>}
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
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 10, padding: '8px', border: '1px dashed var(--sa-border)', borderRadius: 10, fontSize: 14, fontWeight: 700, color: 'var(--sa-accent)', textDecoration: 'none', boxSizing: 'border-box' }}
                          >
                            + Ajouter une station
                          </a>
                          <div style={{ fontSize: 13, color: 'var(--sa-muted)', marginTop: 6, textAlign: 'center' }}>
                            Créée hors de ce Super Event — à rattacher ensuite via sa fiche → Éditer → Super Event.
                          </div>
                        </div>
                  )
                  if (tel) {
                    const acces = accesSuperEvent(se.id, proVue, seEvents.map(e => ({ id: e.id, nom: e.nom, module: e.module, cfg: e.cfg })))
                    const un = (c: string) => acces.filter(a => a.cle === c)
                    const etats: Etat[] = [{ lbl: libStatut[st], ton: st === 'en_cours' ? 'vert' : st === 'a_venir' ? 'ambre' : 'gris' }]
                    if (se.status === 'pending') etats.push({ lbl: 'À valider', ton: 'ambre' })
                    /* Rien n'est retiré : tout ce qui n'est pas dans les trois accès est dans « Plus ». */
                    const plus: ActionTel[] = [
                      ...un('vue-pro'),
                      { cle: 'qr', icone: 'scan', label: 'QR', onClick: () => openDrawer('superevent', se.id, 'qr') },
                      ...accesRapides(se.id).map(a => ({ cle: a.label.toLowerCase(), icone: a.icone, label: a.label, href: a.href })),
                      { cle: 'fiche-complete', icone: 'chart', label: 'Fiche complète', href: `/dashboard/operations/${q}` },
                      { cle: 'stations', icone: 'pin', label: ouvert === se.id ? 'Masquer les stations' : 'Stations', onClick: () => setOuvert(ouvert === se.id ? null : se.id) },
                      { cle: 'dupliquer', icone: 'copy', label: 'Dupliquer', onClick: () => { setSource(se); setNom(''); setRes(null) } },
                      ...(orga ? [{ cle: 'organisateur', icone: 'building', label: `Organisateur : ${orga.nom}`, onClick: () => openDrawer('pro', orga.id) }] : []),
                    ]
                    return (
                      <CarteTel key={se.id} attributs={{ 'data-vignette-se': se.id }} teinte={TEINTE_SUPER} titrePlus={se.nom}
                        visuel={<LogoSuperEvent se={se} taille={44} />} nom={se.nom} sous={periodeFr(se.date_d, se.date_f) || 'Dates non renseignées'} etats={etats}
                        chiffres={[
                          /* Chaque tuile ouvre la liste qu'elle compte, dans la fiche (11/12). */
                          { n: seEvents.length, lbl: seEvents.length > 1 ? 'stations' : 'station', icone: 'pin', couleur: COULEUR.se, onClick: () => openDrawer('superevent', se.id, 'stations') },
                          { n: comptes.size, lbl: comptes.size > 1 ? 'pros' : 'pro', icone: 'building', couleur: COULEUR.marine, onClick: () => openDrawer('superevent', se.id, 'pros') },
                          { n: joueursSe[se.id], lbl: (joueursSe[se.id] ?? 0) > 1 ? 'joueurs' : 'joueur', icone: 'users', couleur: COULEUR.anim, onClick: () => openDrawer('superevent', se.id, 'joueurs') },
                          { n: traficSe[se.id]?.flashs, lbl: 'passages', icone: 'scan', couleur: COULEUR.vert, onClick: () => openDrawer('superevent', se.id, 'jeu') },
                        ]}
                        barre={traficSe[se.id] ? { papier: traficSe[se.id].physique, digital: traficSe[se.id].digital } : null}
                        ouvrir={{ label: 'Ouvrir', onClick: () => openDrawer('superevent', se.id) }}
                        rapides={[...un('vue-participant'), ...un('jouer'), ...un('carte')]} plus={plus} detail={detail}>
                        {alerteValidation}
                      </CarteTel>
                    )
                  }
                  return (
                    <div key={se.id} data-vignette-se={se.id} className="sa-kc">
                      <div className="sa-kc-tete">
                        <LogoSuperEvent se={se} taille={40} />
                        <div className="txt">
                          <div className="sa-kc-nom">{se.nom}</div>
                          <div className="sa-kc-dates">{periodeFr(se.date_d, se.date_f) || 'Dates non renseignées'}</div>
                        </div>
                      </div>
                      <div className="sa-kc-etats">
                        <span className="sa-kc-etat" data-etat={st}>{libStatut[st]}</span>
                        {se.status === 'pending' && <span className="sa-kc-etat" data-etat="a_valider">À valider</span>}
                      </div>

                      {alerteValidation}
                      {orga && (
                        <button type="button" className="sa-kc-orga" data-organisateur onClick={() => openDrawer('pro', orga.id)}>
                          <Ico k="building" size={16} />
                          <span className="txt"><span className="lbl">Organisateur</span><b>{orga.nom}</b></span>
                          <span className="va">Fiche complète →</span>
                        </button>
                      )}

                      <ChiffresCarte chiffres={[
                        { n: seEvents.length, lbl: seEvents.length > 1 ? 'stations' : 'station', onClick: () => openDrawer('superevent', se.id, 'stations') },
                        { n: comptes.size, lbl: comptes.size > 1 ? 'pros' : 'pro', onClick: () => openDrawer('superevent', se.id, 'pros') },
                        { n: joueursSe[se.id], lbl: (joueursSe[se.id] ?? 0) > 1 ? 'joueurs' : 'joueur', onClick: () => openDrawer('superevent', se.id, 'joueurs') },
                      ]} />

                      <button type="button" className="sa-kc-principal" data-ouvrir-fiche onClick={() => openDrawer('superevent', se.id)}>
                        <Ico k="file" size={17} />Ouvrir la fiche
                      </button>

                      {/* Toutes les actions de la vignette (option B validee le 28/10 : visibles sans ouvrir la
                          fiche), rangees en grille de deux colonnes, pictogramme et libelle, 44 px. */}
                      <div className="sa-kc-actions" data-actions-se>
                        <ActionsSuperEvent className="sa-kc-act" seId={se.id} proId={proVue} stations={seEvents.map(e => ({ id: e.id, nom: e.nom, module: e.module, cfg: e.cfg }))} />
                        <button type="button" className="sa-kc-act" data-action="qr" onClick={() => openDrawer('superevent', se.id, 'qr')}>
                          <Ico k="scan" size={13} style={{ marginRight: 5 }} />QR
                        </button>
                        {accesRapides(se.id).map(a => (
                          <a key={a.label} href={a.href} className="sa-kc-act">
                            <Ico k={a.icone} size={13} style={{ marginRight: 5 }} />{a.label}
                          </a>
                        ))}
                        <a href={`/dashboard/operations/${q}`} className="sa-kc-act">
                          <Ico k="chart" size={13} style={{ marginRight: 5 }} />Fiche complète
                        </a>
                        <button type="button" className="sa-kc-act" aria-expanded={ouvert === se.id} onClick={() => setOuvert(ouvert === se.id ? null : se.id)}>
                          <Ico k="pin" size={13} style={{ marginRight: 5 }} />{ouvert === se.id ? 'Masquer les stations' : 'Stations'}
                        </button>
                        <button type="button" className="sa-kc-act" data-action="dupliquer"
                          onClick={() => { setSource(se); setNom(''); setRes(null) }}>
                          <Ico k="copy" size={13} style={{ marginRight: 5 }} />Dupliquer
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

        {source && (
          <div ref={formDup} data-form-dupliquer style={{ scrollMarginTop: 64 }}>
            <SectionHeader>Dupliquer « {source.nom} »</SectionHeader>
            <div style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 14, padding: 18 }}>
              <div className="sa-alert info texte" style={{ marginBottom: 14, fontSize: 14 }}>
                Seule la <b>structure</b> est copiée : paramètres, stations de jeu, thème, sondage.
                Les joueurs, tirages, gagnants et stock consommé <b>ne sont jamais repris</b> —
                la nouvelle édition repart à zéro.
              </div>

              <label style={{ display: 'block', fontSize: 14, fontWeight: 700, marginBottom: 5 }}>Nom de la nouvelle édition</label>
              <input value={nom} onChange={e => setNom(e.target.value)} placeholder="Jazz à Nice 2027"
                style={{ width: '100%', padding: '10px 12px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 16, boxSizing: 'border-box', marginBottom: 4 }} />
              {nouvelId && <div style={{ fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 13, color: 'var(--sa-muted)', marginBottom: 12 }}>Identifiant : {nouvelId}</div>}

              <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 130px', minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 14, fontWeight: 700, marginBottom: 5 }}>Début</label>
                  <input type="date" value={dateD} onChange={e => setDateD(e.target.value)}
                    style={{ width: '100%', padding: '9px 11px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 16, boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: '1 1 130px', minWidth: 0 }}>
                  <label style={{ display: 'block', fontSize: 14, fontWeight: 700, marginBottom: 5 }}>Fin</label>
                  <input type="date" value={dateF} onChange={e => setDateF(e.target.value)}
                    style={{ width: '100%', padding: '9px 11px', border: '1px solid var(--sa-border)', borderRadius: 9, fontSize: 16, boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="sa-btn primary" disabled={!nouvelId || enCours} onClick={onDupliquer}>
                  {enCours ? 'Duplication…' : 'Dupliquer la structure'}
                </button>
                <button className="sa-btn" onClick={() => { setSource(null); setRes(null) }}>Annuler</button>
              </div>
            </div>
          </div>
        )}

        {res && (
          <div className={`sa-alert ${res.ok ? 'info' : 'warn'}`} style={{ marginTop: 14, fontSize: 13 }}>
            {res.ok ? (
              <>
                <Ico k="check" size={13} style={{ marginRight: 4, verticalAlign: -2 }} /><b>{res.super_event}</b> créé — {res.events_dupliques} station{(res.events_dupliques ?? 0) > 1 ? 's' : ''} sur {res.events_source} dupliquée{(res.events_dupliques ?? 0) > 1 ? 's' : ''},
                {' '}{res.partenaires_reutilisables} partenaire{(res.partenaires_reutilisables ?? 0) > 1 ? 's' : ''} réutilisable{(res.partenaires_reutilisables ?? 0) > 1 ? 's' : ''}.
                {!!res.events_hors_convention && <> <Ico k="warning" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{res.events_hors_convention} animation(s) hors convention de nommage, non dupliqué(s).</>}
                <br /><span style={{ fontSize: 13, opacity: .8 }}>{res.note}</span>
              </>
            ) : <><Ico k="warning" size={13} style={{ marginRight: 4, verticalAlign: -2 }} />Duplication impossible : {res.raison}</>}
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
