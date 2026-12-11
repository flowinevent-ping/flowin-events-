'use client'

/**
 * Briques communes du Super Admin (Romain, 11/12, telephone d abord) :
 *  - usePartiesReelles : vrais comptes de parties par animation (la colonne events.participants est perimee) ;
 *  - JouerDemo : le vrai parcours joueur en mode demo (?demo=1, rien n est enregistre) ;
 *  - ActionsSuperEvent : Vue participant, Vue pro, Jouer (demo), Carte ;
 *  - RetourEcran : « ← Retour » en haut des pages ;
 *  - QrVignettes : les QR d une animation en vignettes nommees, le QR en grand dans une fenetre ;
 *  - VueDirect : stations en ligne, trafic et camemberts Sexe / Age / Ville.
 * Aucune donnee n est creee ici : tout vient des RPC et des listes deja utilisees ailleurs.
 */
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { cibleJeu } from '@/lib/qrPermalien'
import { fetchQrTraces, avecDefauts, urlDuQr, type QrTrace } from '@/lib/qrTraces'
import { fetchTracking, type TrackingTotaux } from '@/lib/nds'
import { Ico } from '@/lib/proicons'
import { Camembert, type PartCamembert } from './Camembert'
import Diffusion from './Diffusion'

/* ── Vrais comptes ─────────────────────────────────────────────────────────── */

/** Parties reelles par animation (RPC pro_participations_comptes). null tant que le compte n est pas lu,
 *  ou s il est illisible : l ecran n affiche alors aucun chiffre plutot qu un 0 faux. */
export function usePartiesReelles(ids: string[]): Map<string, number> | null {
  const cle = ids.filter(Boolean).join(',')
  const [parties, setParties] = useState<Map<string, number> | null>(null)
  useEffect(() => {
    if (!cle) { setParties(null); return }
    let on = true
    const l = cle.split(',')
    supabase.rpc('pro_participations_comptes', { p_event_ids: l }).then(r => {
      if (!on) return
      if (r.error) { setParties(null); return }
      const m = new Map<string, number>(l.map(id => [id, 0] as [string, number]))
      ;((r.data ?? []) as { event_id: string; n: number }[]).forEach(x => m.set(x.event_id, Number(x.n)))
      setParties(m)
    })
    return () => { on = false }
  }, [cle])
  return parties
}

/* ── Fenetre ───────────────────────────────────────────────────────────────── */

export function Fenetre({ titre, fermer, children, attribut }: { titre: string; fermer: () => void; children: React.ReactNode; attribut?: string }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titre} onClick={fermer}
      style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: '#fff', color: '#1B3A5C', width: 'min(520px,100%)', maxHeight: '88dvh', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '14px 14px 20px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{titre}</div>
          <button {...(attribut ? { [attribut]: '' } : {})} aria-label="Fermer" onClick={fermer}
            style={{ flex: 'none', width: 44, height: 44, borderRadius: '50%', border: 0, background: '#F1F5F9', color: '#1B3A5C', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ── Jouer (demo) ──────────────────────────────────────────────────────────── */

export interface StationJeu { id: string; nom: string; module?: string | null; cfg?: unknown }

/** Adresse du vrai parcours joueur d une animation, en mode demo. */
export const lienJeuDemo = (s: StationJeu): string => cibleJeu({ id: s.id, module: s.module, cfg: s.cfg }) + '&demo=1'

/** « Jouer (démo) » : une seule animation, le lien direct ; plusieurs stations, un petit choix d abord. */
export function JouerDemo({ stations, className = 'sa-btn sm', style }: { stations: StationJeu[]; className?: string; style?: React.CSSProperties }) {
  const [ouvert, setOuvert] = useState(false)
  if (stations.length === 0) return null
  const contenu = <><Ico k="game" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Jouer (démo)</>
  if (stations.length === 1) {
    return <a data-jouer-demo className={className} style={{ textDecoration: 'none', ...style }} href={lienJeuDemo(stations[0])} target="_blank" rel="noreferrer">{contenu}</a>
  }
  return (
    <>
      <button type="button" data-jouer-demo className={className} style={style} onClick={() => setOuvert(true)}>{contenu}</button>
      {ouvert && (
        <Fenetre titre="Choisir une station" fermer={() => setOuvert(false)} attribut="data-jouer-fermer">
          <p style={{ fontSize: 13, color: '#5a6071', margin: '0 0 10px' }}>Mode démo : rien n&apos;est enregistré.</p>
          {stations.map(s => (
            <a key={s.id} data-jouer-station href={lienJeuDemo(s)} target="_blank" rel="noreferrer" onClick={() => setOuvert(false)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48, padding: '8px 12px', marginBottom: 6, border: '1px solid #E2E8F0', borderRadius: 12, textDecoration: 'none', color: '#1B3A5C', fontSize: 15, fontWeight: 700 }}>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{s.nom}</span><span aria-hidden>→</span>
            </a>
          ))}
        </Fenetre>
      )}
    </>
  )
}

/** Les quatre acces d un super event : Vue participant, Vue pro, Jouer (demo), Carte. */
export function ActionsSuperEvent({ seId, proId, stations, className = 'sa-btn sm' }: { seId: string; proId?: string | null; stations: StationJeu[]; className?: string }) {
  const s: React.CSSProperties = { textDecoration: 'none' }
  return (
    <>
      <a className={className} style={s} href={`/se/${encodeURIComponent(seId)}`} target="_blank" rel="noreferrer"><Ico k="users" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Vue participant</a>
      {proId && (
        <a className={className} style={s} href={`/pro/super?pro=${encodeURIComponent(proId)}&se=${encodeURIComponent(seId)}`} target="_blank" rel="noreferrer"><Ico k="building" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Vue pro</a>
      )}
      <JouerDemo stations={stations} className={className} />
      <a className={className} style={s} href={`/dashboard/nds-carte?se=${encodeURIComponent(seId)}`}><Ico k="pin" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />Carte</a>
    </>
  )
}

/* ── Retour ────────────────────────────────────────────────────────────────── */

/** « ← Retour » en haut a gauche de chaque page du Super Admin (sauf l accueil) : ecran precedent,
 *  sinon la page parente quand la page a ete ouverte directement. */
export function RetourEcran() {
  const chemin = usePathname() || ''
  const router = useRouter()
  if (!/^\/dashboard\/.+/.test(chemin)) return null
  const parent = chemin.replace(/\/[^/]+\/?$/, '') || '/dashboard'
  return (
    <div style={{ padding: '10px 16px 0' }}>
      <button type="button" data-retour-ecran
        onClick={() => { if (typeof window !== 'undefined' && window.history.length > 1) router.back(); else router.push(parent) }}
        style={{ minHeight: 44, padding: '6px 14px', borderRadius: 10, border: '1px solid var(--sa-border)', background: 'var(--sa-card)', color: 'var(--sa-text)', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
        ← Retour
      </button>
    </div>
  )
}

/* ── QR en vignettes ───────────────────────────────────────────────────────── */

const nomDuQr = (q: QrTrace) => `${q.type === 'digital' ? 'Lien digital' : 'QR papier'} — ${q.nom}`

/** Les QR d une animation : une vignette par QR (son nom), un toucher l ouvre en grand avec
 *  telecharger et copier le lien (composant Diffusion). */
export function QrVignettes({ eventId, module, titre }: { eventId: string; module?: string | null; titre: string }) {
  const [qrs, setQrs] = useState<QrTrace[] | null>(null)
  const [choisi, setChoisi] = useState<QrTrace | null>(null)
  useEffect(() => {
    let on = true
    setQrs(null); setChoisi(null)
    fetchQrTraces(eventId).then(l => { if (on) setQrs(avecDefauts(l).filter(q => !q.archive_le)) })
    return () => { on = false }
  }, [eventId])
  if (qrs === null) return <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Chargement…</div>
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8 }}>
        {qrs.map(q => (
          <button key={q.id ?? q.source_qr} type="button" data-qr-vignette onClick={() => setChoisi(q)}
            style={{ minHeight: 64, textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', border: '1px solid var(--sa-border)', borderRadius: 12, background: 'var(--sa-card)', color: 'var(--sa-text)', padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}>
            <span style={{ flex: 'none', color: 'var(--sa-accent)', display: 'inline-flex' }}><Ico k={q.type === 'digital' ? 'link' : 'scan'} size={22} /></span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 800, overflowWrap: 'anywhere' }}>{nomDuQr(q)}</span>
              {q.support && <span style={{ display: 'block', fontSize: 13, color: 'var(--sa-muted)' }}>{q.support}</span>}
            </span>
          </button>
        ))}
      </div>
      {choisi && (
        <Fenetre titre={nomDuQr(choisi)} fermer={() => setChoisi(null)} attribut="data-qr-fermer">
          <div style={{ textAlign: 'center' }}>
            <Diffusion url={urlDuQr(choisi, eventId, module)} titre={titre} sousTitre="Scannez pour jouer" qrNom={choisi.nom} support={choisi.support} code={choisi.code_court ?? null} />
          </div>
        </Fenetre>
      )}
    </>
  )
}

/* ── Vue en direct ─────────────────────────────────────────────────────────── */

interface StatsOperation { parties?: number; joueurs?: number; sexe?: PartCamembert[]; age?: PartCamembert[]; code_postal?: PartCamembert[]; par_jour?: { jour: string; parties: number }[] }

const propre = (l: PartCamembert[] | undefined) => (Array.isArray(l) ? l.filter(p => p && p.n > 0).map(p => ({ valeur: String(p.valeur ?? '—'), n: Number(p.n) })) : [])
/* Sans violet : bleu animation, orange super event, puis teintes neutres. */
const PALETTE_DIRECT = ['#3B5CC4', '#C2410C', '#F5A100', '#1D9E75', '#0E7490', '#94A3B8', '#2B47A8', '#FB923C']

/** Un camembert par ecran, carrousel aimante, points de pagination dessous. */
export function CarrouselCamemberts({ vues }: { vues: { titre: string; parts: PartCamembert[]; unite?: string }[] }) {
  const piste = useRef<HTMLDivElement | null>(null)
  const [actif, setActif] = useState(0)
  const aller = (i: number) => { const p = piste.current; if (p) p.scrollTo({ left: i * p.clientWidth, behavior: 'smooth' }) }
  return (
    <div data-camemberts>
      <div ref={piste} onScroll={e => { const p = e.currentTarget; if (p.clientWidth) setActif(Math.round(p.scrollLeft / p.clientWidth)) }}
        style={{ display: 'flex', alignItems: 'flex-start', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
        {vues.map(v => (
          <div key={v.titre} data-camembert={v.titre} style={{ flex: '0 0 100%', minWidth: 0, scrollSnapAlign: 'start', boxSizing: 'border-box' }}>
            {v.parts.length > 0
              ? <Camembert titre={v.titre} parts={v.parts} unite={v.unite} palette={PALETTE_DIRECT} />
              : (
                <div style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 16, padding: 20 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>{v.titre}</div>
                  <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Aucune donnée</div>
                </div>
              )}
          </div>
        ))}
      </div>
      {vues.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 4 }}>
          {vues.map((v, i) => (
            <button key={v.titre} type="button" aria-label={v.titre} aria-current={i === actif} onClick={() => aller(i)}
              style={{ width: 44, height: 44, border: 0, background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
              <span style={{ width: i === actif ? 22 : 10, height: 10, borderRadius: 5, background: i === actif ? 'var(--sa-accent)' : 'var(--sa-border)', transition: 'width .15s' }} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* Code couleur du Super Admin : bleu joueurs, vert passages, ambre parties, marine QR papier. */
/** Variante proposée : une barre horizontale de couleur par valeur, avec le nombre et le pourcentage. */
function BarresRepartition({ vues }: { vues: { titre: string; parts: PartCamembert[] }[] }) {
  return (
    <div data-barres-repartition>
      {vues.map(v => {
        const total = v.parts.reduce((t, p) => t + p.n, 0)
        const max = v.parts.reduce((m, p) => Math.max(m, p.n), 0)
        return (
          <div key={v.titre} data-barres={v.titre} style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 16, padding: 14, marginBottom: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>{v.titre}</div>
            {total === 0 && <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Aucune donnée</div>}
            {v.parts.slice(0, 6).map((p, i) => (
              <div key={p.valeur} style={{ marginBottom: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, fontWeight: 700 }}>
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{p.valeur}</span>
                  <span style={{ flex: 'none', fontWeight: 900, color: PALETTE_DIRECT[i % PALETTE_DIRECT.length] }}>{Math.round((p.n / total) * 1000) / 10} % <span style={{ color: 'var(--sa-muted)', fontWeight: 600 }}>· {p.n}</span></span>
                </div>
                <div aria-hidden style={{ height: 12, borderRadius: 6, background: '#EEF1F5', marginTop: 3 }}>
                  <div style={{ width: `${Math.max(2, Math.round((p.n / max) * 100))}%`, height: '100%', borderRadius: 6, background: PALETTE_DIRECT[i % PALETTE_DIRECT.length] }} />
                </div>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}

/** Parties jour par jour (operation_stats.par_jour) : une ligne par jour, une barre, le nombre. Pas de défilement de côté. */
function PartiesParJour({ jours }: { jours: { jour: string; parties: number }[] }) {
  const l = jours.filter(j => j && j.jour && Number(j.parties) > 0)
  const max = l.reduce((m, j) => Math.max(m, Number(j.parties)), 0)
  return (
    <div data-parties-jour style={{ background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 16, padding: 14, marginBottom: 14 }}>
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Parties par jour</div>
      {l.length === 0 && <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Non renseigné</div>}
      {l.map(j => (
        <div key={j.jour} style={{ display: 'grid', gridTemplateColumns: '64px minmax(0,1fr) 36px', alignItems: 'center', gap: 8, minHeight: 24, fontSize: 13, fontWeight: 700 }}>
          <span style={{ color: 'var(--sa-muted)' }}>{new Date(j.jour + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
          <span aria-hidden style={{ height: 10, borderRadius: 5, background: '#EEF1F5' }}><span style={{ display: 'block', height: '100%', borderRadius: 5, width: `${Math.max(3, Math.round((Number(j.parties) / max) * 100))}%`, background: '#B45309' }} /></span>
          <span style={{ textAlign: 'right', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{j.parties}</span>
        </div>
      ))}
    </div>
  )
}

function Chiffre({ n, lbl, grand, icone, couleur = '#1B3A5C' }: { n: number | string; lbl: string; grand?: boolean; icone?: string; couleur?: string }) {
  return (
    <div className="sa-vd-chiffre" {...(grand ? { 'data-grand': '' } : {})} style={{ background: couleur + '1F', borderRadius: 14, padding: '10px 12px', minWidth: 0, ['--vd' as string]: couleur } as React.CSSProperties}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {icone && <span aria-hidden style={{ flex: 'none', width: 30, height: 30, borderRadius: 10, background: '#fff', color: couleur, display: 'grid', placeItems: 'center' }}><Ico k={icone} size={17} /></span>}
        <div className="n" style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: couleur }}>{n}</div>
      </div>
      <div className="l" style={{ fontSize: 13, color: '#1B3A5C', fontWeight: 800, marginTop: 3 }}>{lbl}</div>
    </div>
  )
}

/**
 * Vue « en direct » d une animation ou d un super event : stations en ligne, trafic
 * (passages, QR papier, lien digital), parties, joueurs, puis Sexe / Age / Ville.
 * Les chiffres viennent des RPC operation_stats et station_tracking ; relus chaque minute
 * tant qu une station est en ligne.
 */
export function VueDirect({ eventIds, seId, enLigne, station }: {
  eventIds: string[]; seId?: string | null; enLigne?: { live: number; total: number }
  /** Trafic d'UNE station : ses propres passages (ligne de station_tracking), et ses parties jour par jour.
      Sans cela, une station affichait les passages de tout le super event. */
  station?: string
}) {
  const cle = eventIds.filter(Boolean).join(',')
  const [stats, setStats] = useState<StatsOperation | null | 'erreur'>(null)
  const [trafic, setTrafic] = useState<TrackingTotaux | null>(null)
  const [traficLu, setTraficLu] = useState(false)
  const [tic, setTic] = useState(0)
  const live = enLigne?.live ?? 0
  const [barres, setBarres] = useState(false)
  useEffect(() => { try { setBarres(/[?&]graph=barres\b/.test(window.location.search)) } catch { /* rien */ } }, [])
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => setTic(x => x + 1), 60000)
    return () => clearInterval(t)
  }, [live])
  useEffect(() => {
    if (!cle) { setStats({}); setTrafic(null); return }
    let on = true
    supabase.rpc('operation_stats', { p_events: cle.split(','), p_se: seId ?? null })
      .then(r => { if (on) setStats(r.error ? 'erreur' : ((r.data ?? {}) as StatsOperation)) })
    if (seId) fetchTracking(seId, { tout: true }).then(t => {
      if (!on) return
      const ligne = station ? (t?.stations ?? []).find(x => x.event_id === station) : null
      setTrafic(station ? (ligne ? { flashs: ligne.flashs, physique: ligne.physique, digital: ligne.digital, parties: ligne.parties, joueurs: ligne.joueurs, rejoue: ligne.rejoue } : null) : (t?.totaux ?? null))
      setTraficLu(true)
    })
    else { setTrafic(null); setTraficLu(true) }
    return () => { on = false }
  }, [cle, seId, tic, station])

  if (!cle) return <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Aucune donnée</div>
  if (stats === null) return <div style={{ fontSize: 14, color: 'var(--sa-muted)' }}>Chargement…</div>
  const s = stats === 'erreur' ? null : stats
  return (
    <div data-vue-direct>
      {enLigne && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 800, marginBottom: 10 }}>
          <span aria-hidden style={{ width: 10, height: 10, borderRadius: '50%', background: live > 0 ? '#15803D' : 'var(--sa-border)' }} />
          {live} station{live > 1 ? 's' : ''} en ligne sur {enLigne.total}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8, marginBottom: 14 }}>
        {trafic && <Chiffre n={trafic.flashs} lbl="Passages" icone="scan" couleur="#15803D" />}
        {trafic && <Chiffre n={trafic.physique} lbl="QR papier" icone="file" couleur="#1B3A5C" />}
        {trafic && <Chiffre n={trafic.digital} lbl="Lien digital" icone="link" couleur="#3B5CC4" />}
        {s && typeof s.parties === 'number' && <Chiffre n={s.parties} lbl="Parties" icone="game" couleur="#B45309" />}
        {s && typeof s.joueurs === 'number' && <Chiffre n={s.joueurs} lbl="Joueurs" icone="users" couleur="#3B5CC4" grand />}
      </div>
      {/* D'où viennent les passages, d'un coup d'œil : QR papier (marine) et lien digital (bleu). */}
      {trafic && trafic.physique + trafic.digital > 0 && (
        <div data-barre-qr style={{ margin: '-4px 0 14px' }}>
          <div aria-hidden style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: '#E2E7EE' }}>
            <span style={{ width: `${Math.round((trafic.physique / (trafic.physique + trafic.digital)) * 100)}%`, background: '#1B3A5C' }} /><span style={{ flex: 1, background: '#3B5CC4' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800, marginTop: 3 }}>
            <span style={{ color: '#1B3A5C' }}>QR papier {Math.round((trafic.physique / (trafic.physique + trafic.digital)) * 100)} %</span>
            <span style={{ color: '#3B5CC4' }}>Digital {100 - Math.round((trafic.physique / (trafic.physique + trafic.digital)) * 100)} %</span>
          </div>
        </div>
      )}
      {!s && !trafic && <div style={{ fontSize: 14, color: 'var(--sa-muted)', marginBottom: 12 }}>Aucune donnée</div>}
      {station && traficLu && !trafic && <div data-passages-absents style={{ fontSize: 14, color: 'var(--sa-muted)', marginBottom: 12 }}>Passages : non renseigné</div>}
      {station && s && <PartiesParJour jours={Array.isArray(s.par_jour) ? s.par_jour : []} />}
      {/* PROPOSITION À VALIDER (11/12) : ajouter « ?graph=barres » à l'adresse montre les mêmes répartitions en barres
          horizontales avec pourcentage. Sans ce paramètre, les camemberts restent (Romain avait refusé les barres). */}
      {s && (barres
        ? <BarresRepartition vues={[
            { titre: 'Sexe', parts: propre(s.sexe) },
            { titre: 'Âge', parts: propre(s.age) },
            { titre: 'Ville (code postal)', parts: propre(s.code_postal) },
          ]} />
        : <CarrouselCamemberts vues={[
            { titre: 'Sexe', parts: propre(s.sexe), unite: 'joueurs' },
            { titre: 'Âge', parts: propre(s.age), unite: 'joueurs' },
            { titre: 'Ville (code postal)', parts: propre(s.code_postal), unite: 'joueurs' },
          ]} />
      )}
    </div>
  )
}
