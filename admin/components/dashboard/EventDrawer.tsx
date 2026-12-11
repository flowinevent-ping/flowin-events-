'use client'

import { cibleJeu } from '@/lib/qrPermalien'
import { usePartiesReelles, QrVignettes } from './AccesSuperAdmin'
import TraficStation from './TraficStation'
import { useState, useMemo, useEffect } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import { upsertEvent, deleteEvent, fetchEventParticipants, fetchGagnants, type GagnantRow } from '@/lib/dashboard'
import { fetchSuperEvents, type SuperEvent } from '@/lib/nds'
import { etatTirage, LIBELLE_ETAT_TIRAGE, libelleStatut, libelleModule } from '@/lib/operations'
import { HeroFiche, TEINTE_ANIM, useTelephone } from './SaMobile'
import { fetchBanquesToutes, type Banque } from '@/lib/banques'
import { uploaderLogo, redimensionnerImage } from '@/lib/upload'
import { DrawerTabs, FieldRow, SectionHeader, StatusChip, ModuleChip } from './DashboardUI'
import { SousOnglets, SousOngletVide } from './SousOnglets'
import Diffusion from './Diffusion'
import ReglesDiffusion from './ReglesDiffusion'
import ParcoursMobil from '@/components/pro/ParcoursMobil'
import type { FlowinEvent, FlowinJoueur, FlowinPartenaire } from '@/lib/types'
import { Ico, IcoModule } from '@/lib/proicons'
import { BASE_CANONIQUE } from '@/lib/qrPermalien'

function fmt(d?: string | null) {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('fr-FR')
}
function fmtDT(d?: string | null) {
  if (!d) return '-'
  return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function EventDrawer() {
  const { drawer, closeDrawer, setDrawerTab, events, setEvents, pros, lots, partenaires, openDrawer } = useDashboard()
  /* Vrai nombre de parties (la colonne events.participants est périmée) ; null = chiffre non lu, rien n'est affiché. */
  const partiesReelles = usePartiesReelles(drawer.id ? [drawer.id] : [])
  const tel = useTelephone()
  const [edit, setEdit] = useState(drawer.edit)
  const [form, setForm] = useState<Partial<FlowinEvent>>({})
  const [saving, setSaving] = useState(false)
  const [savingJeu, setSavingJeu] = useState(false)
  const [segments, setSegments] = useState<{ label: string; color: string; perdant?: boolean }[]>([])
  const [segmentsInit, setSegmentsInit] = useState(false)
  const [banques, setBanques] = useState<Banque[]>([])
  const [quizBanquesSel, setQuizBanquesSel] = useState<string[]>([])
  const [quizNbQ, setQuizNbQ] = useState(5)
  const [quizTimerOn, setQuizTimerOn] = useState(true)
  const [quizTimerSec, setQuizTimerSec] = useState(30)
  /* "Manche" = un ecran de vote (image/logo + etoiles), lu cote joueur depuis
     cfg.vote_manches en priorite (VoteClient.tsx) — avec repli sur les cles
     historiques voteItems/comediens/standupComediens pour les events deja
     configures avant l'ajout de ce champ. Gabarit fixe et simple (pas de
     Canva libre) : demande de Romain. */
  const [manches, setManches] = useState<{ id: string; nom: string; emoji?: string; genre?: string; desc?: string; image?: string; logo?: string; texte?: string }[]>([])
  const [uploadingManche, setUploadingManche] = useState<number | null>(null)
  const [uploadErreurManche, setUploadErreurManche] = useState('')
  /* Sous-onglet de l onglet Participants. Les 3 compteurs affiches la n etaient
     pas cliquables : ils deviennent le filtre lui-meme, sans rien ajouter. */
  const [vueParticipants, setVueParticipants] = useState<'tous' | 'optin' | 'sans'>('tous')
  const [participants, setParticipants] = useState<FlowinJoueur[]>([])
  const [loadingPart, setLoadingPart] = useState(false)
  const [partEvId, setPartEvId] = useState<string | null>(null)

  const ev = useMemo(() => events.find(x => x.id === drawer.id), [events, drawer.id])
  // pro ne peut pas etre un hook (pas besoin), mais doit rester AVANT le early return
  // pour que les hooks qui en dependent (gagnants) restent, eux, inconditionnels.
  const pro = pros.find(p => p.id === ev?.pro_id)

  /* Le drawer n est jamais demonte entre deux events : sans remise a zero, on
     affichait la liste de l event precedent sous le nom du nouveau — et depuis
     que les compteurs sont des sous-onglets, on affichait aussi ses chiffres.
     On memorise l event REELLEMENT charge (partEvId) au lieu de tester une liste
     vide : un event sans aucun participant est un cas legitime, et le tester par
     participants.length === 0 relancerait la requete en boucle. */
  useEffect(() => {
    setParticipants([])
    setVueParticipants('tous')
  }, [ev?.id])

  useEffect(() => {
    if (drawer.tab !== 'participants' || !ev || partEvId === ev.id) return
    let vivant = true
    const idCharge = ev.id
    setLoadingPart(true)
    fetchEventParticipants(idCharge).then(rows => {
      if (!vivant) return
      setParticipants(rows)
      setPartEvId(idCharge)
      setLoadingPart(false)
    })
    return () => { vivant = false }
  }, [drawer.tab, ev, partEvId])

  useEffect(() => {
    setSegmentsInit(false)
    const cfg = (ev?.cfg ?? {}) as Record<string, unknown>
    setSegments(((cfg.spinSegments as typeof segments) ?? []))
    setQuizBanquesSel(((cfg.quizBanques as string[]) ?? []))
    setQuizNbQ((cfg.quizNbQuestions as number) ?? 5)
    const qt = cfg.quizTimer
    setQuizTimerOn(qt !== false)
    setQuizTimerSec(typeof qt === 'number' ? qt : 30)
    setManches(((cfg.vote_manches as typeof manches) ?? (cfg.voteItems as typeof manches) ?? (cfg.comediens as typeof manches) ?? (cfg.standupComediens as typeof manches) ?? []))
    setUploadErreurManche('')
    setSegmentsInit(true)
  }, [ev?.id])

  // Liste globale, non scopee a un event -- chargee une seule fois (Pattern G : le SA n'est pas un pro).
  useEffect(() => { fetchBanquesToutes().then(setBanques) }, [])

  const COULEURS_SEGMENT = ['#7C2D92', '#E0218A', '#F5A100', '#1D9E75', '#378ADD', '#cfc4d8', '#9d4edd', '#ff8fab']

  async function saveSegments() {
    if (!ev) return
    setSavingJeu(true)
    const cfg = { ...((ev.cfg ?? {}) as Record<string, unknown>), spinSegments: segments }
    const ok = await upsertEvent({ id: ev.id, cfg: cfg as FlowinEvent['cfg'] })
    if (ok) setEvents(events.map(x => x.id === ev.id ? { ...x, cfg: cfg as FlowinEvent['cfg'] } : x))
    setSavingJeu(false)
  }

  async function saveQuiz() {
    if (!ev) return
    setSavingJeu(true)
    const cfg = {
      ...((ev.cfg ?? {}) as Record<string, unknown>),
      quizBanques: quizBanquesSel,
      quizNbQuestions: quizNbQ,
      quizTimer: quizTimerOn ? quizTimerSec : false,
    }
    const ok = await upsertEvent({ id: ev.id, cfg: cfg as FlowinEvent['cfg'] })
    if (ok) setEvents(events.map(x => x.id === ev.id ? { ...x, cfg: cfg as FlowinEvent['cfg'] } : x))
    setSavingJeu(false)
  }

  async function saveVote() {
    if (!ev) return
    setSavingJeu(true)
    // Ecrit uniquement la nouvelle cle vote_manches (lue en priorite par
    // VoteClient.tsx) ; la cle historique voteItems reste en base inchangee
    // pour trace, mais n'est plus la source une fois cette fiche enregistree.
    const cfg = { ...((ev.cfg ?? {}) as Record<string, unknown>), vote_manches: manches }
    const ok = await upsertEvent({ id: ev.id, cfg: cfg as FlowinEvent['cfg'] })
    if (ok) setEvents(events.map(x => x.id === ev.id ? { ...x, cfg: cfg as FlowinEvent['cfg'] } : x))
    setSavingJeu(false)
  }

  async function onFichierManche(e: React.ChangeEvent<HTMLInputElement>, i: number) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier || !ev) return
    setUploadErreurManche('')
    setUploadingManche(i)
    const redim = await redimensionnerImage(fichier).catch(() => fichier)
    const res = await uploaderLogo(redim, `vote-manches/${ev.id}`)
    setUploadingManche(null)
    if ('erreur' in res) { setUploadErreurManche(res.erreur); return }
    setManches(manches.map((x, j) => j === i ? { ...x, image: res.url } : x))
  }

  // Ex-violation des Rules of Hooks : ces 2 hooks (+ tri/filtre ci-dessous) etaient
  // declares APRES le `if (!ev) return` -> nombre de hooks variable selon les renders,
  // source potentielle de crash React en changeant d'event dans le drawer. Remontes ici.
  const [gagnants, setGagnants] = useState<GagnantRow[]>([])
  useEffect(() => {
    if (!pro?.partenaire_id) { setGagnants([]); return }
    let on = true
    fetchGagnants().then(all => { if (on) setGagnants(all.filter(g => g.partenaire_id === pro.partenaire_id)) })
    return () => { on = false }
  }, [pro?.partenaire_id])

  const [filtreG, setFiltreG] = useState<'tous' | 'actifs' | 'retires'>('tous')
  const [triG, setTriG] = useState<'recent' | 'nom' | 'valeur'>('recent')

  /* Aucun endroit dans l'UI ne permet de rattacher un event a un super event
     (le champ n'existait dans aucun formulaire) -- ajoute ici pour fermer ce
     trou, signale par Romain (creation de station "style kanban" impossible
     sans ca). */
  const [supers, setSupers] = useState<SuperEvent[]>([])
  useEffect(() => { fetchSuperEvents().then(setSupers) }, [])

  const gagnantsAffiches = useMemo(() => {
    let base = gagnants
    if (filtreG === 'actifs') base = base.filter(g => g.statut !== 'retire')
    if (filtreG === 'retires') base = base.filter(g => g.statut === 'retire')
    const arr = [...base]
    if (triG === 'nom') arr.sort((a, b) => (a.joueur_nom ?? '').localeCompare(b.joueur_nom ?? '', 'fr'))
    else if (triG === 'valeur') arr.sort((a, b) => (Number(b.lot_valeur) || 0) - (Number(a.lot_valeur) || 0))
    else arr.sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
    return arr
  }, [gagnants, filtreG, triG])

  // Un tirage != une personne : un meme joueur peut gagner plusieurs lots (2 cas
  // confirmes sur Auto-Ecole de l'ARA). D'ou la distinction affichee dans l'entete.
  const distinctGagnants = useMemo(
    () => new Set(gagnants.map(g => g.joueur_id ?? g.joueur_email ?? g.joueur_nom)).size,
    [gagnants]
  )

  if (!ev) return (
    <div className="sa-drawer-empty">
      <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      <div>Animation introuvable</div>
    </div>
  )

  const evLots = lots.filter(l => l.event_id === ev.id)
  const evParts = ((ev.cfg?.partenaires ?? []) as string[]).map((id: string) => partenaires.find(p => p.id === id)).filter((x): x is FlowinPartenaire => !!x)
  const qrUrl = `${BASE_CANONIQUE}/parcours/${ev.module}?ev=${ev.id}`

  // Contenu du jeu quiz -- verifie dans le code reel (grep "cfg\." dans chaque *Client.tsx, Pattern H) :
  // QuizClient et QuizsoloClient lisent banques + customQuestions, QuizmasterClient lit SEULEMENT les banques.
  const isQuizFamily = ev.module === 'quiz' || ev.module === 'quizmaster' || ev.module === 'quizsolo'
  const banquesSelectionnees = banques.filter(b => quizBanquesSel.includes(b.id))
  const totalBanques = banquesSelectionnees.reduce((s, b) => s + (b.questions ?? []).filter(q => q.type === 'qcm').length, 0)
  const customCount = ((ev.cfg?.customQuestions as unknown[]) ?? []).length
  const totalDispo = totalBanques + (ev.module !== 'quizmaster' ? customCount : 0)

  function enterEdit() { setForm({ ...ev }); setEdit(true) }

  async function save() {
    setSaving(true)
    const ok = await upsertEvent({ ...form, id: ev.id })
    if (ok) setEvents(events.map(x => x.id === ev.id ? { ...x, ...form } as FlowinEvent : x))
    setSaving(false)
    setEdit(false)
  }

  async function del() {
    if (!confirm(`Supprimer l'animation "${ev.nom}" ? Action irréversible.`)) return
    await deleteEvent(ev.id)
    setEvents(events.filter(x => x.id !== ev.id))
    closeDrawer()
  }

  const f = (k: keyof FlowinEvent) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const tabs = [
    { id: 'infos', label: 'Infos' },
    ...(ev.module === 'spin' ? [{ id: 'jeu', label: 'Contenu du jeu', badge: segments.length }] : []),
    ...(isQuizFamily ? [{ id: 'jeu', label: 'Contenu du jeu', badge: totalDispo }] : []),
    ...(ev.module === 'vote' ? [{ id: 'jeu', label: 'Contenu du jeu', badge: manches.length }] : []),
    /* 11/12 : l'onglet porte le trafic de la station (ouvert depuis la liste des stations et depuis la carte). */
    { id: 'stats', label: 'Trafic' },
    { id: 'participants', label: 'Participants', badge: partiesReelles?.get(ev.id) ?? (participants.length || undefined) },
    { id: 'lots', label: 'Lots', badge: gagnants.length || evLots.length },
    { id: 'qr', label: 'QR' },
    /* FAMILLE I — regle des apercus : un event qui EXISTE se previsualise par
       son vrai parcours (ParcoursMobil), la ou on le consulte. */
    { id: 'apercu', label: 'Aperçu' },
    { id: 'export', label: 'Export' },
  ]

  return (
    <>
      {/* Téléphone (11/12) : en-tête compact comme le bandeau de l'espace pro, bleu Animation. Vue participant
          et Vue pro sont derrière le bouton « Accès ». */}
      {tel && (
        <HeroFiche attribut="data-bandeau-animation" teinte={TEINTE_ANIM} fermer={closeDrawer} titre={ev.nom} titreAcces="Accès à l'animation"
          visuel={<span style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: '#fff', color: TEINTE_ANIM.c1, display: 'grid', placeItems: 'center' }}><IcoModule module={ev.module || 'quiz'} size={24} /></span>}
          etat={{ lbl: libelleStatut(ev.status), ton: ev.status === 'live' ? 'vert' : ev.status === 'upcoming' ? 'ambre' : 'gris' }}
          lignes={[libelleModule(ev.module), pro?.nom]}
          acces={[
            { cle: 'vue-participant', icone: 'users', label: 'Vue participant', href: cibleJeu({ id: ev.id, module: ev.module, cfg: ev.cfg }) + '&demo=1', externe: true },
            ...(ev.pro_id ? [{ cle: 'vue-pro', icone: 'building', label: 'Vue pro', href: `/pro?pro=${encodeURIComponent(ev.pro_id)}`, externe: true }] : []),
          ]} />
      )}
      {!tel && <div className="sa-drawer-h">
        <div>
          <div className="sa-drawer-title"><Ico k="calendar" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{ev.nom}</div>
          <div className="sa-drawer-sub" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusChip status={ev.status} />
            <ModuleChip module={ev.module} />
            <span>{pro?.nom ?? '-'}</span>
          </div>
          {/* Accès total (Romain, 10/12) : le jeu vu par le participant (mode démo, rien n'est enregistré) et l'espace du pro. */}
          <div data-acces-total style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <a className="sa-btn sm" href={cibleJeu({ id: ev.id, module: ev.module, cfg: ev.cfg }) + '&demo=1'} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
              <Ico k="users" size={13} style={{ marginRight: 5 }} />Vue participant
            </a>
            {ev.pro_id && (
              <a className="sa-btn sm" href={`/pro?pro=${encodeURIComponent(ev.pro_id)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
                <Ico k="building" size={13} style={{ marginRight: 5 }} />Vue pro
              </a>
            )}
          </div>
        </div>
        <button className="sa-drawer-close" onClick={closeDrawer}>×</button>
      </div>}

      <DrawerTabs tabs={tabs} active={drawer.tab} onSelect={setDrawerTab} />

      <div className="sa-drawer-body">
        {drawer.tab === 'infos' && !edit && (
          <>
            {pro?.partenaire_id && (
              <a
                href={`/nds/kit-digital/index.html#${(pro.partenaire_id as string).replace(/^pt-/, '')}`}
                target="_blank" rel="noreferrer"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: '10px 12px', marginBottom: 14, fontSize: 12.5, fontWeight: 700, textDecoration: 'none', color: 'inherit' }}
              >
                <Ico k="package" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Dossier complet du partenaire (A3/A4/A5, vidéo, QR, zip) →
              </a>
            )}
            <FieldRow label="Nom" value={ev.nom} />
            <FieldRow label="Module" value={<ModuleChip module={ev.module} />} />
            <FieldRow label="Statut" value={<StatusChip status={ev.status} />} />
            <FieldRow label="Pro" value={pro?.nom ?? '-'} />
            <FieldRow label="Date début" value={fmt(ev.date_d)} />
            <FieldRow label="Date fin" value={fmt(ev.date_f)} />
            <FieldRow label="Lieu" value={ev.lieu} />
            <FieldRow label="Couleur" value={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 20, height: 20, borderRadius: 4, background: ev.couleur }} />
                <code className="sa-code">{ev.couleur}</code>
              </div>
            } />
            <SectionHeader>Partenaires ({evParts.length})</SectionHeader>
            {evParts.map(p => p && (
              <div key={p.id} className="sa-list-item">
                <span style={{ display: 'inline-flex' }}><Ico k="handshake" size={16} /></span>
                <span>{p.nom}</span>
              </div>
            ))}
          </>
        )}

        {drawer.tab === 'infos' && edit && (
          <>
            <div className="sa-alert info"><Ico k="edit" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Mode édition</div>
            <div className="sa-field">
              <label className="sa-label">Nom</label>
              <input className="sa-input" value={form.nom ?? ''} onChange={f('nom')} />
            </div>
            <div className="sa-field">
              <label className="sa-label">Statut</label>
              <select className="sa-input" value={form.status ?? 'upcoming'} onChange={f('status')}>
                <option value="upcoming">À venir</option>
                <option value="live">En cours</option>
                <option value="past">Passé</option>
                <option value="archived">Archivé</option>
              </select>
            </div>
            <div className="sa-field">
              <label className="sa-label">Lieu</label>
              <input className="sa-input" value={form.lieu ?? ''} onChange={f('lieu')} />
            </div>
            <div className="sa-field">
              <label className="sa-label">Date début</label>
              <input className="sa-input" type="date" value={form.date_d ?? ''} onChange={f('date_d')} />
            </div>
            <div className="sa-field">
              <label className="sa-label">Date fin</label>
              <input className="sa-input" type="date" value={form.date_f ?? ''} onChange={f('date_f')} />
            </div>
            <div className="sa-field">
              <label className="sa-label">Couleur</label>
              <input className="sa-input" type="color" value={form.couleur ?? '#3B5CC4'} onChange={f('couleur')} />
            </div>
            <div className="sa-field">
              <label className="sa-label">Super Event</label>
              {/* Super Event = toujours tirage au sort (Romain, 19/11) : la roue (gain immediat) ne s'y rattache pas. */}
              <select className="sa-input" data-se-select value={form.super_event_id ?? ''} disabled={ev.module === 'spin' && !form.super_event_id} onChange={e => setForm(p => ({ ...p, super_event_id: e.target.value || null }))}>
                <option value="">— Aucun (animation autonome)</option>
                {supers.filter(s => ev.module !== 'spin' || s.id === form.super_event_id).map(s => <option key={s.id} value={s.id}>{s.nom}</option>)}
              </select>
              {ev.module === 'spin' && <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>Roue : gain immédiat, hors Super Event (tirage au sort uniquement).</div>}
            </div>
            <div className="sa-field">
              <label className="sa-label">Description</label>
              <textarea className="sa-input" value={form.description ?? ''} onChange={f('description')} rows={3} />
            </div>
          </>
        )}

        {drawer.tab === 'jeu' && segmentsInit && ev.module === 'spin' && (
          <div>
            <SectionHeader>Segments de la roue</SectionHeader>
            {segments.length === 0 && (
              <div className="sa-empty-inline" style={{ marginBottom: 12 }}>
                Aucun segment — le joueur verra une roue vide. Ajoute au moins 2 segments.
              </div>
            )}
            {segments.map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ width: 20, height: 20, borderRadius: 5, background: s.color, flexShrink: 0, border: '1px solid var(--sa-border)' }} />
                <input
                  className="sa-input" value={s.label} placeholder="Libellé du segment"
                  onChange={e => setSegments(segments.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}
                  style={{ flex: 1 }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--sa-muted)', whiteSpace: 'nowrap' }}>
                  <input
                    type="checkbox" checked={!!s.perdant}
                    onChange={e => setSegments(segments.map((x, j) => j === i ? { ...x, perdant: e.target.checked } : x))}
                  />
                  Perdant
                </label>
                <button className="sa-btn sm" onClick={() => setSegments(segments.filter((_, j) => j !== i))}>Retirer</button>
              </div>
            ))}
            <button
              className="sa-btn sm" style={{ marginTop: 4 }}
              onClick={() => setSegments([...segments, { label: '', color: COULEURS_SEGMENT[segments.length % COULEURS_SEGMENT.length] }])}
            >
              + Ajouter un segment
            </button>
            <div style={{ marginTop: 18 }}>
              <button className="sa-btn primary" onClick={saveSegments} disabled={savingJeu}>
                {savingJeu ? 'Enregistrement…' : '✓ Enregistrer les segments'}
              </button>
            </div>
            <div className="sa-muted" style={{ fontSize: 11.5, marginTop: 10 }}>
              Un segment "Perdant" ne remet aucun lot. Les autres doivent correspondre à un lot réel
              (onglet Lots) pour que le stock se décrémente correctement au tirage.
            </div>
          </div>
        )}

        {drawer.tab === 'jeu' && segmentsInit && isQuizFamily && (
          <div>
            <SectionHeader>Banques de questions</SectionHeader>
            {banques.length === 0 && (
              <div className="sa-empty-inline" style={{ marginBottom: 12 }}>Aucune banque en base.</div>
            )}
            {banques.map(b => {
              const nbQcm = (b.questions ?? []).filter(q => q.type === 'qcm').length
              const checked = quizBanquesSel.includes(b.id)
              const proBanque = pros.find(p => p.id === b.pro_id)
              return (
                <div key={b.id} className="sa-list-item" style={{ alignItems: 'flex-start' }}>
                  <label style={{ display: 'flex', gap: 8, flex: 1, cursor: 'pointer' }}>
                    <input
                      type="checkbox" checked={checked} style={{ marginTop: 3 }}
                      onChange={e => setQuizBanquesSel(
                        e.target.checked ? [...quizBanquesSel, b.id] : quizBanquesSel.filter(x => x !== b.id)
                      )}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{b.nom}</div>
                      <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>
                        {nbQcm} question{nbQcm !== 1 ? 's' : ''} qcm · {b.statut === 'valide' ? 'Validée' : 'Brouillon'} · {proBanque?.nom ?? b.pro_id}
                      </div>
                    </div>
                  </label>
                  <a
                    href={`/pro/banques/${b.id}`} target="_blank" rel="noreferrer"
                    className="sa-btn sm" style={{ flexShrink: 0 }}
                  >
                    Éditer →
                  </a>
                </div>
              )
            })}

            <SectionHeader>Paramètres</SectionHeader>
            <div className="sa-field">
              <label className="sa-label">Nombre de questions posées</label>
              <input
                className="sa-input" type="number" min={1} max={50} value={quizNbQ}
                onChange={e => setQuizNbQ(parseInt(e.target.value) || 1)}
                style={{ maxWidth: 120 }}
              />
            </div>
            {ev.module === 'quiz' && (
              <div className="sa-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  <input type="checkbox" checked={quizTimerOn} onChange={e => setQuizTimerOn(e.target.checked)} />
                  Chrono par question
                </label>
                {quizTimerOn && (
                  <input
                    className="sa-input" type="number" min={5} max={120} value={quizTimerSec}
                    onChange={e => setQuizTimerSec(parseInt(e.target.value) || 30)}
                    style={{ maxWidth: 120 }}
                  />
                )}
              </div>
            )}

            {totalDispo === 0 && (
              <div className="sa-alert warn">
                <Ico k="warning" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Jeu vide — aucune banque sélectionnée ou banques sans question qcm. Le joueur verra un quiz sans questions.
              </div>
            )}
            {totalDispo > 0 && quizNbQ > totalDispo && (
              <div className="sa-alert warn">
                <Ico k="warning" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{quizNbQ} questions demandées mais {totalDispo} seulement disponibles
                {customCount > 0 && ev.module !== 'quizmaster' ? ` (banques + ${customCount} personnalisée${customCount > 1 ? 's' : ''})` : ''}.
                Le jeu tirera au maximum {totalDispo}.
              </div>
            )}
            {ev.module === 'quizmaster' && customCount > 0 && (
              <div className="sa-muted" style={{ fontSize: 11, marginTop: 4, marginBottom: 10 }}>
                {customCount} question{customCount > 1 ? 's' : ''} personnalisée{customCount > 1 ? 's' : ''} en base mais ignorée{customCount > 1 ? 's' : ''} : Quiz Master ne lit que les banques.
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <button className="sa-btn primary" onClick={saveQuiz} disabled={savingJeu}>
                {savingJeu ? 'Enregistrement…' : '✓ Enregistrer'}
              </button>
            </div>
          </div>
        )}

        {drawer.tab === 'jeu' && segmentsInit && ev.module === 'vote' && (
          <div>
            <SectionHeader>Manches à voter (1 à 10)</SectionHeader>
            {manches.length === 0 && (
              <div className="sa-empty-inline" style={{ marginBottom: 12 }}>
                Aucune manche — le joueur verra un vote vide. Ajoute au moins 2 manches.
              </div>
            )}
            {manches.map((it, i) => (
              <div key={it.id} className="sa-support" style={{ marginBottom: 10, padding: 12 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  {/* Bloc image/logo — position constante, comme cote joueur */}
                  <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 14, border: '2px dashed var(--sa-border)', background: 'var(--sa-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {it.image || it.logo
                      ? <img src={it.image || it.logo} alt="" style={{ width: '100%', height: '100%', objectFit: it.image ? 'cover' : 'contain', padding: it.image ? 0 : 6 }} onError={() => setManches(manches.map((x, j) => j === i ? { ...x, image: undefined, logo: undefined } : x))} />
                      : (it.emoji ? <span style={{ fontSize: 22 }}>{it.emoji}</span> : <IcoModule module="quizmaster" size={24} />)
                    }
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                      <label className="sa-btn sm" style={{ cursor: uploadingManche === i ? 'default' : 'pointer' }}>
                        {uploadingManche === i ? 'Envoi…' : 'Choisir une image'}
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style={{ display: 'none' }}
                          disabled={uploadingManche !== null} onChange={e => onFichierManche(e, i)} />
                      </label>
                      <input
                        className="sa-input" value={it.image || it.logo || ''} placeholder="Ou coller une URL (image ou logo)"
                        onChange={e => setManches(manches.map((x, j) => j === i ? { ...x, image: e.target.value, logo: undefined } : x))}
                        style={{ flex: 1 }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                      <input
                        className="sa-input" value={it.emoji ?? ''} placeholder="—"
                        onChange={e => setManches(manches.map((x, j) => j === i ? { ...x, emoji: e.target.value } : x))}
                        style={{ width: 48, textAlign: 'center', flexShrink: 0, padding: '9px 4px' }}
                      />
                      <input
                        className="sa-input" value={it.nom} placeholder="Nom *"
                        onChange={e => setManches(manches.map((x, j) => j === i ? { ...x, nom: e.target.value } : x))}
                        style={{ flex: 1 }}
                      />
                      <input
                        className="sa-input" value={it.genre ?? ''} placeholder="Genre (optionnel)"
                        onChange={e => setManches(manches.map((x, j) => j === i ? { ...x, genre: e.target.value } : x))}
                        style={{ flex: 1 }}
                      />
                    </div>
                    <textarea
                      className="sa-input" value={it.texte ?? ''} placeholder="Texte affiché sous le nom (optionnel)"
                      onChange={e => setManches(manches.map((x, j) => j === i ? { ...x, texte: e.target.value } : x))}
                      style={{ width: '100%', minHeight: 44, resize: 'vertical' }}
                    />
                  </div>
                  <button className="sa-btn sm" onClick={() => setManches(manches.filter((_, j) => j !== i))}>Retirer</button>
                </div>
              </div>
            ))}
            {uploadErreurManche && <div className="sa-aide" style={{ color: '#c0392b', marginBottom: 10 }}>{uploadErreurManche}</div>}
            <button
              className="sa-btn sm" style={{ marginTop: 4 }} disabled={manches.length >= 10}
              onClick={() => setManches([...manches, { id: 'vm-' + Math.random().toString(36).slice(2, 8), nom: '', emoji: '' }])}
            >
              + Ajouter une manche{manches.length >= 10 ? ' (max 10)' : ''}
            </button>
            <div style={{ marginTop: 18 }}>
              <button className="sa-btn primary" onClick={saveVote} disabled={savingJeu}>
                {savingJeu ? 'Enregistrement…' : '✓ Enregistrer'}
              </button>
            </div>
            <div className="sa-muted" style={{ fontSize: 11.5, marginTop: 10 }}>
              Vote par étoiles (1 à 5) — seul mode actuellement implémenté côté joueur. Chaque vote
              est enregistré par participant, exploitable via <code className="sa-code">participations.bonus_answers</code>.
            </div>
          </div>
        )}

        {drawer.tab === 'stats' && (
          <>
            {/* Vue en direct : vrais chiffres calculés en base, jamais les compteurs périmés de l'animation. */}
            <TraficStation eventId={ev.id} seId={ev.super_event_id} enLigne={{ live: ev.status === 'live' ? 1 : 0, total: 1 }} lots={lots} partenaires={partenaires} />
            <div className="sa-kpi-grid-2" style={{ padding: '12px 0 0' }}>
              {participants.length > 0 && <div className="sa-kpi"><div className="sa-kpi-val">{participants.filter(j => j.optin).length}</div><div className="sa-kpi-lbl">Opt-in</div></div>}
              {gagnants.length > 0 && <div className="sa-kpi"><div className="sa-kpi-val">{gagnants.length}</div><div className="sa-kpi-lbl">Gagnants</div></div>}
              <div className="sa-kpi"><div className="sa-kpi-val">{evLots.length}</div><div className="sa-kpi-lbl">Lots</div></div>
            </div>
          </>
        )}

        {drawer.tab === 'participants' && (() => {
          const vus = vueParticipants === 'optin' ? participants.filter(j => j.optin)
            : vueParticipants === 'sans' ? participants.filter(j => !j.optin)
            : participants
          return (
          <>
            <div style={{ marginBottom: 12 }}>
              <SousOnglets
                libelle="Vue"
                actif={vueParticipants}
                onSelect={v => setVueParticipants(v as 'tous' | 'optin' | 'sans')}
                onglets={[
                  { id: 'tous', label: 'Tous', badge: participants.length },
                  { id: 'optin', label: 'Opt-in', badge: participants.filter(j => j.optin).length },
                  { id: 'sans', label: 'Sans opt-in', badge: participants.filter(j => !j.optin).length },
                ]}
              />
            </div>
            {loadingPart && <div className="sa-loading">Chargement…</div>}
            {!loadingPart && participants.length === 0 && <div className="sa-empty-inline">Aucun participant</div>}
            {!loadingPart && participants.length > 0 && vus.length === 0 && (
              <SousOngletVide
                libelle={vueParticipants === 'optin' ? 'Opt-in' : 'Sans opt-in'}
                raison={`Aucun participant dans cette vue, sur ${participants.length} au total.`}
              />
            )}
            {vus.map(p => (
              <div key={p.id} className="sa-list-item" onClick={() => openDrawer('joueur', p.id)} style={{ cursor: 'pointer' }}>
                <div className="sa-avatar-sm">{((p.prenom?.[0] ?? '') + (p.nom?.[0] ?? '')).toUpperCase() || '?'}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.prenom} {p.nom}</div>
                  <div style={{ fontSize: 13, color: 'var(--sa-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.email}</div>
                  {/* 11/12 : sur telephone le code et l accord passaient a la ligne en deux morceaux ; ils sont sous le nom. */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {p.ticket_code && <code className="sa-code">{p.ticket_code}</code>}
                    <span className={`sa-chip ${p.optin ? 'live' : ''}`}>{p.optin ? 'Contact autorisé' : 'Sans accord'}</span>
                  </div>
                </div>
              </div>
            ))}
          </>
          )
        })()}

        {drawer.tab === 'lots' && (
          <>
            <ReglesDiffusion eventId={ev.id} superEventId={ev.super_event_id} module={ev.module} />
            {pro?.partenaire_id ? (
              <>
                <div
                  onClick={() => openDrawer('partenaire', pro.partenaire_id as string)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--sa-subtle)', borderRadius: 10, padding: '10px 12px', marginBottom: 12, cursor: 'pointer', fontSize: 12.5, fontWeight: 700 }}
                >
                  <Ico k="handshake" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Voir la fiche partenaire complète (billets, facture, com) →
                </div>
                <SectionHeader>{gagnants.length} tirage{gagnants.length > 1 ? 's' : ''}</SectionHeader>
                {gagnants.length > 0 && (
                  <div style={{ fontSize: 11, color: 'var(--sa-muted)', marginTop: -6, marginBottom: 10 }}>
                    {distinctGagnants} gagnant{distinctGagnants > 1 ? 's' : ''} distinct{distinctGagnants > 1 ? 's' : ''}
                    {distinctGagnants < gagnants.length ? ' — certains ont gagné plusieurs lots' : ''}
                  </div>
                )}
                {gagnants.length > 0 && (
                  <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {/* Meme filtre qu avant, meme etat : seul l habillage rejoint
                        celui des sous-onglets, pour qu il n y ait qu une seule
                        facon de filtrer dans tout le dashboard. */}
                    <SousOnglets
                      libelle="Vue"
                      actif={filtreG}
                      onSelect={v => setFiltreG(v as 'tous' | 'actifs' | 'retires')}
                      onglets={[
                        { id: 'tous', label: 'Tous' },
                        { id: 'actifs', label: 'Non utilisés' },
                        { id: 'retires', label: 'Utilisés' },
                      ]}
                    />
                    <select
                      className="sa-input"
                      style={{ marginLeft: 'auto', fontSize: 11.5, padding: '4px 8px', width: 'auto' }}
                      value={triG}
                      onChange={e => setTriG(e.target.value as 'recent' | 'nom' | 'valeur')}
                    >
                      <option value="recent">Plus récent</option>
                      <option value="nom">Nom A→Z</option>
                      <option value="valeur">Valeur</option>
                    </select>
                  </div>
                )}
                {gagnants.length === 0 && <div className="sa-empty-inline">Aucun gagnant</div>}
                {gagnants.length > 0 && gagnantsAffiches.length === 0 && <div className="sa-empty-inline">Aucun résultat pour ce filtre</div>}
                {gagnantsAffiches.map(g => (
                  <div
                    key={g.id}
                    className="sa-list-item"
                    onClick={() => g.joueur_id && openDrawer('joueur', g.joueur_id)}
                    style={{ cursor: g.joueur_id ? 'pointer' : 'default' }}
                  >
                    <span style={{ display: 'inline-flex' }}><Ico k="gift" size={24} /></span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{g.joueur_nom ?? '—'} — {g.lot_nom ?? '—'}</div>
                      <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>
                        {g.lot_valeur != null ? `${g.lot_valeur} €` : ''}
                        {g.retrait_token && (
                          <> · <a
                            href={`/nds/billets-partenaires.html?t=${encodeURIComponent(g.retrait_token)}`}
                            target="_blank" rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            style={{ color: 'inherit' }}
                          >voir le billet</a></>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {/* Avant : 2 etats lus directement sur `statut`, qui
                          confondait « jamais appele » et « confirme, pas
                          encore retire » sous un meme « Libre » -- source
                          unique maintenant (lib/operations.ts), audit UX du
                          20/10. */}
                      {(() => {
                        const etat = etatTirage(g)
                        return <span className={`sa-chip${etat === 'retire' ? ' live' : ''}`}>{LIBELLE_ETAT_TIRAGE[etat]}</span>
                      })()}
                      {g.statut === 'retire' && g.retire_at && (
                        <div style={{ fontSize: 9.5, color: 'var(--sa-muted)', marginTop: 3 }}>{fmtDT(g.retire_at)}</div>
                      )}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <>
                <SectionHeader>{evLots.length} lot{evLots.length > 1 ? 's' : ''}</SectionHeader>
                {evLots.length === 0 && <div className="sa-empty-inline">Aucun lot</div>}
                {evLots.map(l => (
                  <div key={l.id} className="sa-list-item">
                    <span style={{ display: 'inline-flex' }}><Ico k="gift" size={22} /></span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700 }}>{l.titre || l.nom}</div>
                      <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>{l.valeur} €</div>
                    </div>
                    {l.retire && <span className="sa-chip live">Utilisé</span>}
                  </div>
                ))}
              </>
            )}
          </>
        )}

        {drawer.tab === 'apercu' && (
          <ParcoursMobil
            events={[{ id: ev.id, module: ev.module, nom: ev.nom, super_event_id: ev.super_event_id }]}
            showTitle={false}
          />
        )}

        {drawer.tab === 'qr' && (
          <div>
            {/* 11/12 : plus de grand QR au milieu ; une vignette par QR, un toucher l'ouvre en grand (télécharger, copier le lien). */}
            <QrVignettes eventId={ev.id} module={ev.module} titre={ev.nom} />
            {pro && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--sa-border)', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div
                  onClick={() => openDrawer('pro', pro.id, 'qrliens')}
                  style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: '10px 12px', cursor: 'pointer', fontSize: 12.5, fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}
                >
                  <Ico k="phone" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />QR multi-stations & liens à usage unique <span>→</span>
                </div>
                {ev.super_event_id && <a
                  href={`/dashboard/nds-comm?se=${encodeURIComponent(ev.super_event_id)}`} target="_blank" rel="noreferrer"
                  style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: '10px 12px', fontSize: 12.5, fontWeight: 700, display: 'flex', justifyContent: 'space-between', textDecoration: 'none', color: 'inherit' }}
                >
                  <Ico k="camera" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Logo, kit com et visuels du partenaire <span>→</span>
                </a>}
              </div>
            )}
          </div>
        )}

        {drawer.tab === 'export' && (
          <div style={{ padding: '0 4px' }}>
            <SectionHeader>Exports disponibles</SectionHeader>
            {[
              { label: 'Joueurs (CSV)', desc: `${participants.length} participants`, fn: () => telechargerCsv(`joueurs-${ev.id}.csv`, participants, ['prenom', 'nom', 'email', 'ticket_code', 'optin']) },
              { label: 'Opt-in (CSV)', desc: `${participants.filter(j => j.optin).length} contacts`, fn: () => telechargerCsv(`optin-${ev.id}.csv`, participants.filter(j => j.optin), ['prenom', 'nom', 'email']) },
              { label: 'Gagnants (CSV)', desc: `${gagnants.length} gagnants`, fn: () => telechargerCsv(`gagnants-${ev.id}.csv`, gagnants, ['joueur_nom', 'joueur_email', 'lot_nom', 'lot_valeur', 'statut']) },
            ].map(item => (
              <div key={item.label} className="sa-list-item" style={{ cursor: 'pointer' }} onClick={item.fn}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{item.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--sa-muted)' }}>{item.desc}</div>
                </div>
                <span className="sa-btn" style={{ fontSize: 12, padding: '4px 10px' }}>↓</span>
              </div>
            ))}
          </div>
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

/** Genere un CSV en memoire et declenche son telechargement -- aucun backend requis. */
function telechargerCsv<T extends object>(nomFichier: string, lignes: T[], colonnes: (keyof T)[]) {
  const entete = colonnes.join(';')
  const corps = lignes.map(l => colonnes.map(c => {
    const v = l[c]
    const s = v == null ? '' : String(v)
    return s.includes(';') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
  }).join(';')).join('\n')
  const blob = new Blob(['\uFEFF' + entete + '\n' + corps], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = nomFichier
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
