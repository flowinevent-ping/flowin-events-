'use client'

/**
 * DRAWER SUPER EVENT — le seul des cinq qui n existait pas.
 *
 * Un super event regroupe plusieurs stations de jeu ; jusqu ici il n avait
 * aucune fiche, et ses informations etaient reparties sur quatre pages du menu.
 * Ce drawer les rassemble SANS RIEN RECONSTRUIRE :
 *  - les compteurs viennent du DashboardContext deja charge ;
 *  - les chiffres par station viennent de fetchTracking (la RPC station_tracking
 *    deja utilisee par la page Statistiques) ;
 *  - les joueurs d une station passent par <JoueursGagnantsStation> ;
 *  - les ecrans lourds (resultat journalier, rapport detaille, participants)
 *    restent leurs pages : on y va par un raccourci, on ne les recopie pas.
 *
 * Deux niveaux : onglets, puis sous-onglets. Un sous-onglet sans contenu propre
 * le dit (SousOngletVide) au lieu d afficher celui d a cote.
 *
 * 10/12 (Romain) : bandeau orange Super Event, logo, boutons « Vue participant »,
 * « Vue pro » et « Carte », onglet « Jeu », onglet « Outils » pour tous, et une
 * fiche lisible a 390 px (onglets en carrousel, cartes empilees, aucun tableau).
 * Rien n est propre a une edition : aucun identifiant n est compare ici.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { libelleModule, tirageRetire } from '@/lib/operations'
import { ChiffresLot, EnteteCommerce, clesComptesSuperEvent, cleNomLot } from './TraficStation'
import { useRouter } from 'next/navigation'
import { useDashboard } from '@/contexts/DashboardContext'
import { fetchSuperEvents, fetchCrmParticipants, fetchTracking, type SuperEvent, type StationTracking } from '@/lib/nds'
import { supabase } from '@/lib/supabase'
import { DrawerTabs, SectionHeader, StatusChip, ModuleChip } from './DashboardUI'
import { SousOnglets, SousOngletVide, sousOngletActif, type SousOnglet } from './SousOnglets'
import TirageSuperEvent from './TirageSuperEvent'
import LogoSuperEvent from './LogoSuperEvent'
import JoueursGagnantsStation from '@/components/pro/JoueursGagnantsStation'
import { ActionsSuperEvent, QrVignettes, VueDirect } from './AccesSuperAdmin'
import { lienPortee } from '@/lib/portee'
import { Ico } from '@/lib/proicons'
import { ACCENT_SUPER } from '@/lib/charte'
import { HeroFiche, TEINTE_SUPER, accesSuperEvent, useTelephone, type Etat } from './SaMobile'
import { periodeFr } from './KanbanOnglets'

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—')

/* Meme degrade que le bandeau de la page publique /se/<id>. */
const BANDEAU_SE = 'linear-gradient(135deg,#C2410C 0%,#E05A0E 55%,#FF8A14 100%)'

/* Habillage propre a la fiche : accent orange, onglets en carrousel aimante,
   et sur telephone des zones de toucher de 44 px et une police de 13 px au moins. */
const CSS_FICHE = `
.se-fiche .sa-drawer-tabs,.se-fiche .sa-sous-onglets{scroll-snap-type:x proximity;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.se-fiche .sa-drawer-tabs::-webkit-scrollbar,.se-fiche .sa-sous-onglets::-webkit-scrollbar{display:none}
.se-fiche .sa-drawer-tab,.se-fiche .sa-sous-onglet{scroll-snap-align:start;flex:0 0 auto}
.se-fiche .se-carte{border:1px solid var(--sa-border);border-radius:12px;background:var(--sa-card);padding:12px;margin-bottom:8px;min-width:0;font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.se-fiche .se-carte .t{font-weight:800;font-size:15px;color:var(--sa-text)}
.se-fiche .se-carte .m{color:var(--sa-muted);font-size:13px}
.se-fiche .se-chiffres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}
.se-fiche .se-chiffres>div{background:var(--sa-subtle);border-radius:9px;padding:7px 6px;text-align:center;min-width:0}
.se-fiche .se-chiffres b{display:block;font-size:20px;font-weight:900;line-height:1.1}
.se-fiche .se-chiffres span{display:block;font-size:13px;color:var(--sa-muted)}
.se-fiche .se-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.se-fiche .se-actions .sa-btn{min-height:44px;font-size:13px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;box-sizing:border-box}
.se-fiche .se-choix{width:100%;min-height:44px;font-size:14px;font-family:inherit;border:1px solid var(--sa-border);border-radius:10px;padding:0 10px;background:var(--sa-card);color:var(--sa-text);margin-bottom:12px}
.se-fiche .se-note{font-size:14px;color:var(--sa-muted);line-height:1.5;margin:0 0 12px}
.se-bandeau-btn{min-height:44px;padding:0 12px;border-radius:12px;background:#fff;color:#C2410C;font-weight:800;font-size:14px;display:inline-flex;align-items:center;gap:6px;text-decoration:none;border:0;cursor:pointer;font-family:inherit;box-sizing:border-box}
.se-bandeau-btn:hover{background:#FFF3EA}
@media (max-width:900px){
  .se-fiche .sa-drawer-tabs{padding:0 10px;scroll-padding:0 10px}
  .se-fiche .sa-drawer-tab{min-height:44px;font-size:14px;padding:10px 12px}
  .se-fiche .sa-sous-onglets{padding:8px 10px;scroll-padding:0 10px}
  .se-fiche .sa-sous-onglet{min-height:44px;font-size:13px;padding:5px 14px}
  .se-fiche .sa-sous-onglets-lbl,.se-fiche .sa-fil-drawer{display:none}
  .se-fiche .sa-drawer-body{padding:14px 12px}
  .se-fiche .sa-ligne{min-height:44px}
  .se-fiche .sa-ligne .n{font-size:14px}
  .se-fiche .sa-section-h{font-size:13px;letter-spacing:.04em}
  .se-fiche .sa-ligne .d,.se-fiche .sa-ligne .r,.se-fiche .sa-kpi-lbl,.se-fiche .sa-field-label,.se-fiche .sa-sous-onglet-vide .d,.se-fiche .sa-tab-badge,.se-fiche .sa-sous-onglet-n,.se-fiche .sa-chip{font-size:13px}
  .se-fiche .sa-ligne .r{white-space:normal}
  .se-fiche .sa-field-row{flex-direction:column;gap:2px}
  .se-fiche .sa-field-label{width:auto;text-transform:none;letter-spacing:0}
  .se-fiche .sa-btn,.se-fiche .sa-drawer-body button,.se-fiche .sa-drawer-body select,.se-fiche .sa-drawer-body input:not([type=checkbox]):not([type=radio]){min-height:44px}
}
`

/* Onglets et sous-onglets. Aucun ne cree de fonctionnalite : chacun regroupe
   ce qui existait ailleurs, ou renvoie vers la page qui le porte deja. */
const ONGLETS: { id: string; label: string; sous: SousOnglet[] }[] = [
  { id: 'apercu', label: "Vue d'ensemble", sous: [
    { id: 'direct', label: 'En direct' },
    { id: 'chiffres', label: 'Chiffres clés' },
    { id: 'infos', label: 'Informations' },
  ] },
  { id: 'jeu', label: 'Jeu', sous: [
    { id: 'stations', label: 'Par station' },
    { id: 'joueurs', label: 'Joueurs passés' },
    { id: 'questions', label: 'Questions' },
    { id: 'lots', label: 'Lots' },
    { id: 'tirages', label: 'Tirages passés' },
  ] },
  { id: 'stations', label: 'Stations de jeu', sous: [
    { id: 'toutes', label: 'Toutes' },
    { id: 'nds', label: 'Du super event' },
    { id: 'part', label: 'Chez les partenaires' },
    { id: 'kanban', label: 'Kanban' },
  ] },
  { id: 'joueurs', label: 'Joueurs', sous: [
    { id: 'acces', label: 'Où les trouver' },
  ] },
  { id: 'lots', label: 'Lots & tirages', sous: [
    { id: 'lots', label: 'Lots' },
    { id: 'tirage', label: 'Tirage au sort' },
    { id: 'acces', label: 'Stock et gagnants' },
  ] },
  { id: 'pros', label: 'Pros & partenaires', sous: [
    { id: 'tous', label: 'Tous' },
    { id: 'organisateur', label: 'Organisateur' },
    { id: 'stations', label: 'Stations' },
    { id: 'partenaires', label: 'Partenaires' },
  ] },
  { id: 'qr', label: 'QR', sous: [
    { id: 'acces', label: 'QR' },
  ] },
  { id: 'rapports', label: 'Rapports', sous: [
    { id: 'acces', label: 'Les quatre rapports' },
  ] },
  /* Les outils valent pour tout super event ; ceux du format « Quiz + bonus »
     n apparaissent que si le super event porte ce module. */
  { id: 'outils', label: 'Outils', sous: [
    { id: 'acces', label: 'Accès' },
  ] },
]

/**
 * Un module ouvert DEPUIS cette fiche, deja cadre sur elle.
 * `se` est ajoute a l URL par <Raccourci> lui-meme : c est ce qui manquait —
 * les 11 raccourcis ouvraient la page GENERALE, donc on cliquait « Tirage »
 * depuis « Jazz a Nice 2027 » et on tombait sur les tirages de Nuits du Sud.
 */
function Raccourci({ href, titre, desc, statique, se }: { href: string; titre: string; desc: string; statique?: boolean; se?: string }) {
  const router = useRouter()
  return (
    <button
      className="sa-ligne"
      onClick={() => {
        const url = lienPortee(href, { se })
        if (statique) window.location.href = url; else router.push(url)
      }}
    >
      <span>
        <span className="n">{titre}</span>
        <span className="d">{desc}</span>
      </span>
      <span className="r">{statique ? '↗' : '→'}</span>
    </button>
  )
}

/** Passages, parties, joueurs d une station ; « Aucune donnée » si rien n a ete mesure. */
function Chiffres({ t }: { t: StationTracking | undefined }) {
  if (!t) return <div className="m" style={{ marginTop: 6 }}>Aucune donnée</div>
  return (
    <div className="se-chiffres">
      <div><b>{t.flashs}</b><span>passages</span></div>
      <div><b>{t.parties}</b><span>parties</span></div>
      <div><b>{t.joueurs}</b><span>joueurs</span></div>
    </div>
  )
}

interface TirageLigne { id: string; joueur_nom: string | null; lot_nom: string | null; event_id: string | null; partenaire_id: string | null; statut: string | null; created_at: string | null; retire_at: string | null }
interface LotSe { id: string; libelle: string | null; valeur: number | null }
interface BanqueLue { id: string; nom: string | null; questions: unknown }
interface CompteSe { cle: string; nom: string; roles: string[]; stations: number; ouvrir: () => void }


export default function SuperEventDrawer() {
  const { drawer, closeDrawer, setDrawerTab, events, lots, pros, partenaires, openDrawer } = useDashboard()
  const [sous, setSous] = useState<Record<string, string>>({})
  const [supers, setSupers] = useState<SuperEvent[]>([])

  useEffect(() => { fetchSuperEvents({ avecGabarit: true }).then(setSupers) }, [])

  const seId = drawer.id ?? ''
  const se = supers.find(s => s.id === seId) ?? null

  /* Tout ce qui suit vient du contexte deja charge : aucune requete de plus. */
  const evs = useMemo(
    () => events.filter(e => e.super_event_id === seId)
      .sort((a, b) => (a.nom || '').localeCompare(b.nom || '', 'fr')),
    [events, seId],
  )
  const idsEvs = useMemo(() => new Set(evs.map(e => e.id)), [evs])
  const lotsSe = useMemo(() => lots.filter(l => l.event_id && idsEvs.has(l.event_id)), [lots, idsEvs])

  /* Organisateur = le pro porte par le super event (super_events.pro_id), jamais un identifiant ecrit ici. */
  const orgaId = se?.pro_id ?? null

  /* Comptes du super event : organisateur, pros des stations, partenaires rattaches. Un commerce qui est
     a la fois partenaire et pro (pros.partenaire_id) n apparait qu une fois, et ouvre sa fiche pro. */
  const comptes = useMemo(() => {
    const parCle: Record<string, CompteSe> = {}
    const ordre: string[] = []
    const ajouter = (cle: string, nom: string, role: string, ouvrir: () => void) => {
      if (!parCle[cle]) { parCle[cle] = { cle, nom, roles: [], stations: 0, ouvrir }; ordre.push(cle) }
      if (parCle[cle].roles.indexOf(role) < 0) parCle[cle].roles.push(role)
    }
    const ajouterPro = (id: string, role: string) => {
      const p = pros.find(x => x.id === id)
      ajouter('pro:' + id, p?.nom ?? id, role, () => openDrawer('pro', id))
    }
    /* Même règle que la carte de la liste (clesComptesSuperEvent) : le nombre de « pros » ne peut plus différer. */
    clesComptesSuperEvent(seId, orgaId, evs, partenaires, pros).forEach(c => {
      if (c.cle.indexOf('pro:') === 0) {
        ajouterPro(c.cle.slice(4), c.role)
        if (c.role === 'Station') parCle[c.cle].stations += 1
      } else {
        const pt = partenaires.find(x => x.id === c.partenaireId)
        if (pt) ajouter(c.cle, pt.nom, 'Partenaire', () => openDrawer('partenaire', pt.id))
      }
    })
    return ordre.map(c => parCle[c]).sort((a, b) =>
      (a.roles.indexOf('Organisateur') >= 0 ? 0 : 1) - (b.roles.indexOf('Organisateur') >= 0 ? 0 : 1) || a.nom.localeCompare(b.nom, 'fr'))
  }, [orgaId, evs, partenaires, pros, seId, openDrawer])

  /* Vrais chiffres calculés en base (08/12). Les compteurs portés par les stations
     (events.participants, gagnants, joueurs_optin) ne sont pas tenus à jour : NDS affichait
     113 participations au lieu de 986, 0 gagnant, 0 opt-in. */
  const [vrais, setVrais] = useState<{ parties: number; joueurs: number; optin: number | null } | null>(null)
  const [tirages, setTirages] = useState<TirageLigne[] | null>(null)
  const [lotsDuSe, setLotsDuSe] = useState<LotSe[]>([])
  const [suivi, setSuivi] = useState<StationTracking[] | null>(null)
  const cleEvs = evs.map(e => e.id).join(',')
  useEffect(() => {
    setVrais(null); setTirages(null); setLotsDuSe([]); setSuivi(null)
    if (!seId) return
    let on = true
    supabase.from('tirages').select('id,joueur_nom,lot_nom,event_id,partenaire_id,statut,created_at,retire_at')
      .eq('super_event_id', seId).neq('statut', 'annule').order('created_at', { ascending: false })
      .then(r => { if (on && !r.error) setTirages((r.data ?? []) as TirageLigne[]) })
    supabase.from('se_lots').select('id,libelle,valeur').eq('super_event_id', seId).order('rang')
      .then(r => { if (on && !r.error) setLotsDuSe((r.data ?? []) as LotSe[]) })
    /* Tout l historique, sans bornage aux dates : une station jouee hors periode reste visible. */
    fetchTracking(seId, { tout: true }).then(t => { if (on) setSuivi(t?.stations ?? []) })
    if (cleEvs) {
      const ids = cleEvs.split(',')
      Promise.all([
        supabase.rpc('operation_stats', { p_events: ids, p_se: seId }),
        fetchCrmParticipants(seId).catch(() => null),
      ]).then(([st, crm]) => {
        if (!on || st.error) return
        const d = (st.data ?? {}) as { parties?: number; joueurs?: number }
        const optin = crm ? new Set(crm.filter(c => c.optin).map(c => c.joueur_id)).size : null
        setVrais({ parties: Number(d.parties ?? 0), joueurs: Number(d.joueurs ?? 0), optin })
      })
    }
    return () => { on = false }
  }, [seId, cleEvs])
  const totalParticipants = vrais ? vrais.parties : null
  const totalGagnants = tirages ? tirages.length : null
  const totalOptin = vrais && vrais.optin != null ? vrais.optin : null
  const enCours = evs.filter(e => e.status === 'live').length
  const suiviDe = (id: string) => (suivi ?? []).find(s => s.event_id === id)

  const ong = ONGLETS.find(o => o.id === drawer.tab) ?? ONGLETS[0]
  const sActif = sousOngletActif(ong.sous, sous[ong.id])
  const majSous = (id: string) => setSous(x => ({ ...x, [ong.id]: id }))
  /* Un chiffre touché ouvre la liste qu'il compte (11/12 : pas de tuile morte). */
  const aller = (onglet: string, sousOnglet?: string) => { if (sousOnglet) setSous(x => ({ ...x, [onglet]: sousOnglet })); setDrawerTab(onglet) }

  const tabs = [
    { id: 'apercu', label: "Vue d'ensemble" },
    { id: 'jeu', label: 'Jeu' },
    { id: 'stations', label: 'Stations', badge: evs.length },
    { id: 'joueurs', label: 'Joueurs', badge: totalParticipants ?? undefined },
    { id: 'lots', label: 'Lots & tirages', badge: lotsSe.length },
    { id: 'pros', label: 'Pros', badge: comptes.length },
    { id: 'qr', label: 'QR' },
    { id: 'rapports', label: 'Rapports' },
    { id: 'outils', label: 'Outils' },
  ]

  /* L onglet actif reste visible dans le carrousel d onglets (telephone). */
  const racine = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = racine.current?.parentElement?.querySelector('.sa-drawer-tab.active') as HTMLElement | null
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [ong.id])

  /* Une station « du super event » appartient a l organisateur ; les autres sont chez des commerces
     partenaires. Sans organisateur declare, on prend le pro qui porte le plus de stations. */
  const proStations = orgaId && evs.some(e => e.pro_id === orgaId) ? orgaId
    : evs.length
      ? evs.map(e => e.pro_id).sort((a, b) =>
          evs.filter(x => x.pro_id === b).length - evs.filter(x => x.pro_id === a).length)[0]
      : null

  const evsFiltres = sActif === 'nds' ? evs.filter(e => e.pro_id === proStations)
    : sActif === 'part' ? evs.filter(e => e.pro_id !== proStations)
    : evs

  const colonnes: { cle: string; titre: string }[] = [
    { cle: 'upcoming', titre: 'À venir' },
    { cle: 'live', titre: 'En cours' },
    { cle: 'past', titre: 'Terminées' },
  ]

  /* Onglet Jeu : la station regardee (joueurs passes, questions). */
  const [stationJeu, setStationJeu] = useState('')
  useEffect(() => { setStationJeu('') }, [seId])
  const stationChoisie = evs.find(e => e.id === stationJeu) ?? evs[0] ?? null
  const ChoixStation = evs.length > 1 ? (
    <select className="se-choix" aria-label="Station" value={stationChoisie?.id ?? ''} onChange={e => setStationJeu(e.target.value)}>
      {evs.map(e => <option key={e.id} value={e.id}>{e.nom}</option>)}
    </select>
  ) : null

  /* Questions du jeu : les banques rattachees a la station (cfg.quizBanques, cfg.bonusBanques), en lecture. */
  const idsBanques = useMemo(() => {
    const c = (stationChoisie?.cfg ?? {}) as { quizBanques?: unknown; bonusBanques?: unknown }
    const l = ([] as unknown[]).concat(Array.isArray(c.quizBanques) ? c.quizBanques : [], Array.isArray(c.bonusBanques) ? c.bonusBanques : [])
    return l.filter((x, i) => typeof x === 'string' && l.indexOf(x) === i) as string[]
  }, [stationChoisie])
  const cleBanques = idsBanques.join(',')
  const [banques, setBanques] = useState<BanqueLue[] | null>(null)
  const voirQuestions = ong.id === 'jeu' && sActif === 'questions'
  useEffect(() => {
    if (!voirQuestions) return
    if (!cleBanques) { setBanques([]); return }
    let on = true
    setBanques(null)
    supabase.from('banques').select('id,nom,questions').in('id', cleBanques.split(','))
      .then(r => { if (on) setBanques(r.error ? [] : (r.data ?? []) as BanqueLue[]) })
    return () => { on = false }
  }, [voirQuestions, cleBanques])

  /* Lots du jeu, rangés PAR COMMERCE (11/12 : on ne voyait pas qui offre le lot, et deux commerces au même
     libellé étaient additionnés). Stock = quantité prévue (lots.quantite) ; gagnés = tirages non annulés ;
     retirés = billet validé chez le commerçant (tirageRetire). Le commerce est le partenaire du lot
     (lots.partenaire_id, tirages.partenaire_id) ; les lots du super event lui-même sont rangés à part. */
  const lotsJeu = useMemo(() => {
    interface LigneLot { nom: string; stock: number | null; gagnes: number; retires: number }
    interface Groupe { cle: string; nom: string; logo: string | null; ordre: number; lots: LigneLot[]; parNom: Record<string, LigneLot> }
    const groupes: Record<string, Groupe> = {}
    const groupe = (ptId: string | null | undefined, eventId?: string | null): Groupe => {
      const pt = ptId ? partenaires.find(p => p.id === ptId) : undefined
      const ev = !pt && eventId ? evs.find(e => e.id === eventId) : undefined
      const proEv = ev ? pros.find(p => p.id === ev.pro_id) : undefined
      const cle = pt ? 'pt:' + pt.id : proEv ? 'pro:' + proEv.id : ev ? 'ev:' + ev.id : ptId ? 'pt:' + ptId : 'se'
      if (!groupes[cle]) {
        groupes[cle] = {
          cle, ordre: cle === 'se' ? 0 : 1, lots: [], parNom: {},
          nom: pt ? pt.nom : proEv ? proEv.nom : ev ? ev.nom : cle === 'se' ? 'Lots du super event' : 'Commerce non renseigné',
          logo: pt ? ((pt.image_url || '').trim() || null) : null,
        }
      }
      return groupes[cle]
    }
    const ligne = (g: Groupe, nom: string): LigneLot => {
      const c = cleNomLot(nom)
      if (!g.parNom[c]) { g.parNom[c] = { nom, stock: null, gagnes: 0, retires: 0 }; g.lots.push(g.parNom[c]) }
      return g.parNom[c]
    }
    lotsDuSe.forEach(l => { if (l.libelle) ligne(groupe(null), l.libelle) })
    lotsSe.forEach(l => {
      const nom = l.titre || l.nom
      if (!nom) return
      const x = ligne(groupe(l.partenaire_id, l.event_id), nom)
      if (typeof l.quantite === 'number') x.stock = (x.stock ?? 0) + l.quantite
    })
    ;(tirages ?? []).forEach(t => {
      if (!t.lot_nom) return
      /* Un tirage sans partenaire dont le libellé est un lot du super event va avec lui. */
      const duSe = !t.partenaire_id && groupes.se && groupes.se.parNom[cleNomLot(t.lot_nom)]
      const x = ligne(duSe ? groupes.se : groupe(t.partenaire_id, t.event_id), t.lot_nom)
      x.gagnes += 1
      if (tirageRetire(t)) x.retires += 1
    })
    return Object.keys(groupes).map(c => groupes[c]).sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr'))
  }, [lotsDuSe, lotsSe, tirages, partenaires, pros, evs])

  const proVue = orgaId ?? proStations
  const tel = useTelephone()
  /* État réel d'après les dates (le statut en base n'est pas remis à jour) : vert en cours, ambre à venir, neutre terminé. */
  const etatSe: Etat | undefined = (() => {
    if (!se || !se.date_d) return undefined
    const j = new Date(); j.setHours(0, 0, 0, 0)
    const d = new Date(se.date_d); d.setHours(0, 0, 0, 0)
    const f = new Date(se.date_f ?? se.date_d); f.setHours(23, 59, 59, 999)
    if (f < j) return { lbl: 'Terminé', ton: 'gris' }
    return d > j ? { lbl: 'À venir', ton: 'ambre' } : { lbl: 'En cours', ton: 'vert' }
  })()
  const nbJoueurs = vrais ? vrais.joueurs : null

  return (
    <div ref={racine} className="se-fiche" style={{ display: 'contents', ['--sa-accent' as string]: ACCENT_SUPER, ['--sa-accent-dark' as string]: '#9A3412', ['--sa-accent-light' as string]: '#FF8A14' } as React.CSSProperties}>
      <style dangerouslySetInnerHTML={{ __html: CSS_FICHE }} />

      {/* Téléphone (11/12) : en-tête compact comme le bandeau de l'espace pro. Les chiffres tiennent sur une
          ligne ; Vue participant, Vue pro, Jouer (démo) et Carte sont derrière le bouton « Accès ». */}
      {tel && (
        <HeroFiche attribut="data-bandeau-se" teinte={TEINTE_SUPER} fermer={closeDrawer} etat={etatSe} titre={se?.nom ?? seId} titreAcces="Accès au super event"
          visuel={<LogoSuperEvent se={se} taille={44} bord />}
          lignes={[
            se ? (periodeFr(se.date_d, se.date_f) || 'Dates non renseignées') : 'Chargement…',
            <span key="c" data-compteurs-fiche>
              <button type="button" className="sa-touche" data-compteur="stations" onClick={() => aller('stations', 'toutes')}>{evs.length} station{evs.length > 1 ? 's' : ''}</button>
              {' · '}
              <button type="button" className="sa-touche" data-compteur="pros" onClick={() => aller('pros', 'tous')}>{comptes.length} pro{comptes.length > 1 ? 's' : ''}</button>
            </span>,
          ]}
          acces={accesSuperEvent(seId, proVue, evs.map(e => ({ id: e.id, nom: e.nom, module: e.module, cfg: e.cfg })))} />
      )}
      {/* Bandeau Super Event : meme orange que la page publique, logo, nom, dates, compteurs. */}
      {!tel && <div data-bandeau-se style={{ background: BANDEAU_SE, color: '#fff', padding: '12px 14px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LogoSuperEvent se={se} taille={44} bord />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{se?.nom ?? seId}</div>
            <div style={{ fontSize: 13, fontWeight: 600, opacity: .95, marginTop: 2 }}>
              {se ? `${fmt(se.date_d)} → ${fmt(se.date_f)}` : 'Chargement…'}{enCours > 0 ? ` · ${enCours} en cours` : ''}
            </div>
          </div>
          <button aria-label="Fermer" onClick={closeDrawer} style={{ flexShrink: 0, width: 44, height: 44, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.22)', color: '#fff', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
          {([[evs.length, 'stations'], [comptes.length, 'pros'], [nbJoueurs == null ? '…' : nbJoueurs, 'joueurs']] as [number | string, string][]).map(([n, l]) => (
            <button type="button" key={l} data-compteur={l} onClick={() => aller(l)} style={{ background: '#fff', color: ACCENT_SUPER, borderRadius: 12, padding: '5px 10px', display: 'inline-flex', alignItems: 'baseline', gap: 5, border: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
              <b style={{ fontSize: 17, fontWeight: 900 }}>{n}</b>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#5a6071' }}>{l}</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <ActionsSuperEvent seId={seId} proId={proVue} className="se-bandeau-btn" stations={evs.map(e => ({ id: e.id, nom: e.nom, module: e.module, cfg: e.cfg }))} />
        </div>
      </div>}

      <DrawerTabs tabs={tabs} active={ong.id} onSelect={setDrawerTab} />
      <SousOnglets onglets={ong.sous} actif={sActif} onSelect={majSous} />

      <div className="sa-drawer-body">
        <div className="sa-fil-drawer">Super event › <b>{ong.label}</b> › <b>{ong.sous.find(x => x.id === sActif)?.label}</b></div>

        {ong.id === 'apercu' && sActif === 'direct' && (
          <VueDirect eventIds={evs.map(e => e.id)} seId={seId} enLigne={{ live: enCours, total: evs.length }} />
        )}

        {ong.id === 'qr' && (
          stationChoisie ? (
            <>
              {ChoixStation}
              <QrVignettes eventId={stationChoisie.id} module={stationChoisie.module} titre={stationChoisie.nom} />
            </>
          ) : <SousOngletVide libelle="QR" raison="Aucune donnée" />
        )}

        {ong.id === 'apercu' && sActif === 'chiffres' && (
          <>
            <div className="sa-kpi-grid" style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--sa-border)', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))' }}>
              <button type="button" className="sa-kpi" data-kpi="stations" onClick={() => aller('stations', 'toutes')}><div className="sa-kpi-val">{evs.length}</div><div className="sa-kpi-lbl">Stations</div></button>
              {totalParticipants != null && <button type="button" className="sa-kpi" data-kpi="parties" onClick={() => aller('jeu', 'stations')}><div className="sa-kpi-val">{totalParticipants}</div><div className="sa-kpi-lbl">Parties</div></button>}
              {nbJoueurs != null && <button type="button" className="sa-kpi" data-kpi="joueurs" onClick={() => aller('joueurs')}><div className="sa-kpi-val">{nbJoueurs}</div><div className="sa-kpi-lbl">Joueurs</div></button>}
              {totalOptin != null && <button type="button" className="sa-kpi" data-kpi="optin" onClick={() => aller('joueurs')}><div className="sa-kpi-val">{totalOptin}</div><div className="sa-kpi-lbl">Opt-in</div></button>}
              {totalGagnants != null && <button type="button" className="sa-kpi" data-kpi="gagnants" onClick={() => aller('jeu', 'tirages')}><div className="sa-kpi-val">{totalGagnants}</div><div className="sa-kpi-lbl">Gagnants</div></button>}
            </div>
            <p className="se-note" style={{ marginTop: 12 }}>
              Chiffres calculés en base. Flashs et chiffres publiables : onglet Rapports.
            </p>
          </>
        )}

        {ong.id === 'apercu' && sActif === 'infos' && (
          se ? (
            <>
              <div className="sa-field-row"><div className="sa-field-label">Nom</div><div className="sa-field-value">{se.nom}</div></div>
              <div className="sa-field-row"><div className="sa-field-label">Identifiant</div><div className="sa-field-value">{se.id}</div></div>
              <div className="sa-field-row"><div className="sa-field-label">Période</div><div className="sa-field-value">{fmt(se.date_d)} → {fmt(se.date_f)}</div></div>
              <div className="sa-field-row"><div className="sa-field-label">Statut</div><div className="sa-field-value">{se.status ?? '—'}</div></div>
              <div className="sa-field-row"><div className="sa-field-label">Jeu</div><div className="sa-field-value">{libelleModule(se.module)}</div></div>
              <div className="sa-field-row"><div className="sa-field-label">Description</div><div className="sa-field-value">{se.description || '—'}</div></div>
            </>
          ) : <SousOngletVide libelle="Informations" raison="Super event introuvable dans la liste." />
        )}

        {/* ── Jeu : ce qui s est passe, station par station ── */}
        {ong.id === 'jeu' && sActif === 'stations' && (
          evs.length === 0 ? <SousOngletVide libelle="Par station" raison="Aucune donnée" /> : (
            <>
              {suivi === null && <p className="se-note">Chargement…</p>}
              {evs.map(e => (
                <div key={e.id} className="se-carte" data-station-jeu={e.id}>
                  <div className="t">{e.nom}</div>
                  <div className="m">{pros.find(p => p.id === e.pro_id)?.nom ?? '—'}</div>
                  {suivi !== null && <Chiffres t={suiviDe(e.id)} />}
                  <div className="se-actions">
                    <button className="sa-btn sm" data-trafic={e.id} onClick={() => openDrawer('event', e.id, 'stats')}>Trafic</button>
                    <button className="sa-btn sm" onClick={() => { setStationJeu(e.id); majSous('joueurs') }}>Joueurs passés</button>
                    <button className="sa-btn sm" onClick={() => { setStationJeu(e.id); majSous('questions') }}>Questions</button>
                  </div>
                </div>
              ))}
            </>
          )
        )}

        {ong.id === 'jeu' && sActif === 'joueurs' && (
          stationChoisie ? (
            <>
              {ChoixStation}
              <JoueursGagnantsStation key={stationChoisie.id} eventId={stationChoisie.id} titre={stationChoisie.nom} cartes />
            </>
          ) : <SousOngletVide libelle="Joueurs passés" raison="Aucune donnée" />
        )}

        {ong.id === 'jeu' && sActif === 'questions' && (
          stationChoisie ? (
            <>
              {ChoixStation}
              {banques === null && <p className="se-note">Chargement…</p>}
              {banques !== null && banques.length === 0 && <SousOngletVide libelle="Questions" raison="Aucune donnée" />}
              {(banques ?? []).map(b => {
                const qs = (Array.isArray(b.questions) ? b.questions : []) as { id?: string; texte?: string; label?: string; options?: unknown[]; bonne?: number }[]
                return (
                  <div key={b.id} data-banque={b.id}>
                    <SectionHeader>{b.nom ?? b.id} · {qs.length} question{qs.length > 1 ? 's' : ''}</SectionHeader>
                    {qs.length === 0 && <p className="se-note">Aucune donnée</p>}
                    {qs.map((q, i) => (
                      <div key={q.id ?? i} className="se-carte">
                        <div className="t">{q.texte || q.label || '—'}</div>
                        {(Array.isArray(q.options) ? q.options : []).map((o, j) => {
                          const texte = typeof o === 'string' ? o : String((o as { label?: string; val?: string })?.label ?? (o as { val?: string })?.val ?? '')
                          const juste = typeof q.bonne === 'number' && q.bonne === j
                          return (
                            <div key={j} style={{ marginTop: 4, fontWeight: juste ? 800 : 400, color: juste ? '#15803D' : 'inherit' }}>
                              {juste && <Ico k="check" size={13} style={{ marginRight: 4, verticalAlign: -2 }} />}{texte}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                )
              })}
            </>
          ) : <SousOngletVide libelle="Questions" raison="Aucune donnée" />
        )}

        {ong.id === 'jeu' && sActif === 'lots' && (
          <>
            {tirages === null && <p className="se-note">Chargement…</p>}
            {tirages !== null && lotsJeu.length === 0 && <SousOngletVide libelle="Lots" raison="Aucune donnée" />}
            {lotsJeu.map(g => {
              const gagnes = g.lots.reduce((t, l) => t + l.gagnes, 0), retires = g.lots.reduce((t, l) => t + l.retires, 0)
              return (
                <div key={g.cle} data-lots-commerce={g.cle}>
                  <EnteteCommerce nom={g.nom} logo={g.logo}
                    detail={tirages === null ? undefined : `${gagnes} gagné${gagnes > 1 ? 's' : ''} · ${retires} retiré${retires > 1 ? 's' : ''}`} />
                  {g.lots.map(l => (
                    <div key={l.nom} className="se-carte" data-lot-jeu>
                      <div className="t">{l.nom}</div>
                      <ChiffresLot stock={l.stock} gagnes={tirages === null ? null : l.gagnes} retires={tirages === null ? null : l.retires} />
                    </div>
                  ))}
                </div>
              )
            })}
            <div style={{ marginTop: 12 }}>
              <Raccourci se={seId} href="/dashboard/nds-lots" titre="Stock des lots" desc="Quantités configurées et restantes" />
            </div>
          </>
        )}

        {ong.id === 'jeu' && sActif === 'tirages' && (
          <>
            {tirages === null && <p className="se-note">Chargement…</p>}
            {tirages !== null && tirages.length === 0 && <SousOngletVide libelle="Tirages passés" raison="Aucune donnée" />}
            {tirages !== null && tirages.length > 0 && <SectionHeader>{tirages.length} gagnant{tirages.length > 1 ? 's' : ''} tiré{tirages.length > 1 ? 's' : ''}</SectionHeader>}
            {(tirages ?? []).map(t => (
              <div key={t.id} className="se-carte" data-tirage>
                <div className="t">{t.lot_nom ?? '—'}</div>
                <div>{t.joueur_nom ?? '—'}</div>
                <div className="m">
                  {[evs.find(e => e.id === t.event_id)?.nom, fmt(t.created_at), tirageRetire(t) ? 'Remis' : 'À remettre'].filter(Boolean).join(' · ')}
                </div>
              </div>
            ))}
            <div style={{ marginTop: 12 }}>
              <Raccourci se={seId} href="/dashboard/nds-resultat" titre="Résultat journalier" desc="Jour par jour, station par station" />
              <Raccourci se={seId} href="/dashboard/gagnants" titre="Liste des gagnants" desc="Tirages, confirmations, retraits" />
            </div>
          </>
        )}

        {ong.id === 'stations' && sActif !== 'kanban' && (
          <>
            <SectionHeader>{evsFiltres.length} station{evsFiltres.length > 1 ? 's' : ''}</SectionHeader>
            {evsFiltres.length === 0
              ? <SousOngletVide libelle="Stations" raison="Aucune station dans cette catégorie." />
              : evsFiltres.map(e => (
                <button key={e.id} className="se-carte" data-station={e.id} onClick={() => openDrawer('event', e.id, 'stats')}
                  style={{ display: 'block', width: '100%', textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer' }}>
                  <span className="t" style={{ display: 'block' }}>{e.nom}</span>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                    <StatusChip status={e.status} />
                    <ModuleChip module={e.module} />
                    <span className="m">{pros.find(p => p.id === e.pro_id)?.nom ?? '—'}</span>
                  </span>
                  {suivi !== null && <Chiffres t={suiviDe(e.id)} />}
                </button>
              ))}
            <p className="se-note" style={{ marginTop: 8 }}>Un passage est une ouverture du QR, pas une personne.</p>
          </>
        )}

        {ong.id === 'stations' && sActif === 'kanban' && (
          <div className="sa-cols3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
            {colonnes.map(col => {
              const l = evs.filter(e => e.status === col.cle)
              return (
                <div key={col.cle} style={{ background: 'var(--sa-subtle)', border: '1px solid var(--sa-border)', borderRadius: 10, padding: 9, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--sa-muted)', marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
                    <span>{col.titre}</span><span>{l.length}</span>
                  </div>
                  {l.length === 0 && <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>—</div>}
                  {l.map(e => (
                    <button key={e.id} className="sa-ligne" style={{ marginBottom: 6, padding: '8px 9px' }} onClick={() => openDrawer('event', e.id, 'stats')}>
                      <span style={{ minWidth: 0 }}>
                        <span className="n" style={{ display: 'block', overflowWrap: 'anywhere' }}>{e.nom}</span>
                        <span className="d" style={{ display: 'block' }}>{libelleModule(e.module)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        )}

        {ong.id === 'joueurs' && (
          <>
            {totalParticipants != null && <SectionHeader>{totalParticipants} participations{totalOptin != null ? ` · ${totalOptin} opt-in` : ''}</SectionHeader>}
            <p className="se-note">La liste nominative vit sur sa page, déjà cadrée sur ce super event.</p>
            <Raccourci se={seId} href="/dashboard/nds-participants" titre="Participants du super event" desc="Recherche, opt-in, fidèles, export CSV" />
            <Raccourci se={seId} href="/dashboard/joueurs" titre="Tous les joueurs" desc="Base complète, toutes opérations" />
            <Raccourci se={seId} href="/dashboard/crm-landing" titre="Contacts landing" desc="Contacts capturés par les pages publiques" />
          </>
        )}

        {ong.id === 'lots' && sActif === 'lots' && (
          <>
            <SectionHeader>{lotsSe.length} lot{lotsSe.length > 1 ? 's' : ''} sur ce super event</SectionHeader>
            {lotsSe.length === 0
              ? <SousOngletVide libelle="Lots" raison="Aucun lot rattaché aux stations de ce super event." />
              : lotsSe.map(l => (
                <div key={l.id} className="sa-list-item">
                  <span style={{ display: 'inline-flex' }}><Ico k="gift" size={20} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, overflowWrap: 'anywhere' }}>{l.titre || l.nom}</div>
                    <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>
                      {l.valeur ? `${l.valeur} €` : '—'}{l.quantite ? ` · ${l.quantite} ex.` : ''}
                    </div>
                  </div>
                  {l.retire && <span className="sa-chip live">Utilisé</span>}
                </div>
              ))}
          </>
        )}

        {ong.id === 'lots' && sActif === 'tirage' && (
          <TirageSuperEvent seId={seId} stations={evs.map(e => ({ id: e.id, nom: e.nom }))} />
        )}

        {ong.id === 'lots' && sActif === 'acces' && (
          <>
            <Raccourci se={seId} href="/dashboard/nds-lots" titre="Stock des lots" desc="Quantités configurées et restantes" />
            <Raccourci se={seId} href="/dashboard/gagnants" titre="Liste des gagnants" desc="Tirages, confirmations, retraits — par station" />
          </>
        )}

        {ong.id === 'pros' && (() => {
          const liste = sActif === 'tous' ? comptes
            : comptes.filter(c => c.roles.indexOf(sActif === 'organisateur' ? 'Organisateur' : sActif === 'stations' ? 'Station' : 'Partenaire') >= 0)
          return (
            <>
              {liste.length === 0
                ? <SousOngletVide libelle="Pros & partenaires" raison="Aucun compte dans cette catégorie." />
                : (
                  <>
                    <SectionHeader>{liste.length} compte{liste.length > 1 ? 's' : ''}</SectionHeader>
                    {liste.map(c => (
                      <button key={c.cle} className="sa-ligne" data-compte={c.cle} onClick={c.ouvrir}>
                        <span style={{ minWidth: 0 }}>
                          <span className="n" style={{ display: 'block', overflowWrap: 'anywhere' }}>{c.nom}</span>
                          <span className="d" style={{ display: 'block' }}>
                            {c.roles.join(' · ')}{c.stations > 0 ? ` · ${c.stations} station${c.stations > 1 ? 's' : ''}` : ''}
                          </span>
                        </span>
                        <span className="r">→</span>
                      </button>
                    ))}
                  </>
                )}
              <div style={{ marginTop: 14 }}>
                <Raccourci se={seId} href="/dashboard/demandes-rattachement" titre="Demandes de participation" desc="Commerces qui demandent à rejoindre une opération" />
                {/* Le commercial de CETTE operation : les memes outils que dans
                    le menu, mais deja cadres sur elle. */}
                <Raccourci se={seId} href="/bons-commande-liste.html" titre="Bons de commande & factures" desc="Ce qui a été validé et facturé sur cette opération" statique />
                <Raccourci se={seId} href="/facture-nds.html" titre="Générer une facture" desc="Nouvelle facture rattachée à cette opération" statique />
              </div>
            </>
          )
        })()}

        {ong.id === 'rapports' && (
          <>
            <Raccourci se={seId} href="/dashboard/nds-resultat" titre="Résultat journalier" desc="Jour par jour, station par station" />
            <Raccourci se={seId} href="/dashboard/rapport-points" titre="Rapport détaillé" desc="Par point de jeu, bonus et sondage landing" />
            <Raccourci se={seId} href="/dashboard/statistiques" titre="Statistiques & résultats" desc="Vue complète, chiffres publiables, pics" />
            <Raccourci se={seId} href="/dashboard/track-qr" titre="Origines du trafic" desc="D'où viennent les visiteurs" />
          </>
        )}

        {ong.id === 'outils' && (
          <>
            <Raccourci se={seId} href="/dashboard/nds-carte" titre="Carte du super event" desc="Stations et commerces partenaires à placer" />
            <Raccourci se={seId} href="/dashboard/nds-media" titre="Vidéo & média" desc="Bibliothèque vidéo de l'opération" />
            <Raccourci se={seId} href="/dashboard/demandes-rattachement" titre="Demandes de participation" desc="Commerces qui demandent à rejoindre l'opération" />
            {/* Outils du format « Quiz + bonus » (visuels, kits, plaquettes) : montres seulement quand le
                super event porte ce module, jamais sur un identifiant. */}
            {se?.module === 'nds2026' && (
              <>
                <SectionHeader>Format {libelleModule(se.module)}</SectionHeader>
                <Raccourci se={seId} href="/dashboard/nds-front" titre="Logos, fiches et bandeau" desc="Présence des partenaires sur le front" />
                <Raccourci se={seId} href="/dashboard/nds-comm" titre="Billets & kit com partenaire" desc="Billets, kit de communication par commerce" />
                <Raccourci se={seId} href="/tirage-nds.html" titre="Tirage (outil historique)" desc="Règles d'âge et de code postal de l'édition" statique />
                <Raccourci se={seId} href="/nds-visuels.html" titre="Visuels & vidéos (A4/réseaux/spot)" desc="Génération des supports visuels" statique />
                <Raccourci se={seId} href="/plaquette-nds.html" titre="Plaquette commerciale" desc="Document de présentation" statique />
                <Raccourci se={seId} href="/nds" titre="Plaquette offres & tarifs" desc="Page publique des offres" statique />
                <Raccourci se={seId} href="/pitch-nds.html" titre="Argumentaire téléphonique" desc="Script de prospection" statique />
                <Raccourci se={seId} href="/flowin-partenaire-presentation.html" titre="Présentation partenaire" desc="Support de présentation aux commerces" statique />
                <Raccourci se={seId} href="/nds/kit-digital/index.html" titre="Dossiers partenaires (A3/A4/vidéo/QR)" desc="Kit complet par partenaire" statique />
              </>
            )}
          </>
        )}

      </div>
    </div>
  )
}
