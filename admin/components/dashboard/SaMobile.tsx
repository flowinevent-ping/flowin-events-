'use client'

/**
 * SUPER ADMIN SUR TÉLÉPHONE, AVEC LE VOCABULAIRE DE L'ESPACE PRO (Romain, 11/12 : « plus proche de ce
 * qu'on a fait dans le parcours pro (simple) »).
 *
 * Rien n'est inventé ici : les briques reprennent les styles validés de l'espace pro
 * (components/pro/CarrouselOrange : carte blanche, grand chiffre, bouton pilule, puce d'état ; ProShell :
 * barre du bas) et les teintes de la charte (orange Super Event, bleu Animation, jamais de violet).
 * Actif sous 700 px seulement ; l'ordinateur garde ses écrans.
 *
 *  - useTelephone      : vrai sous 700 px ;
 *  - GrandChiffre      : la carte « FLASHS AUJOURD'HUI 128 » de l'accueil pro ;
 *  - LigneTel          : pictogramme, titre, un chiffre, une puce d'état ;
 *  - CarteTel          : carte de liste (un chiffre par ligne, « Ouvrir », 3 accès, « Plus ») ;
 *  - FeuilleActions    : la feuille du bas qui porte les autres actions ;
 *  - HeroFiche         : en-tête compact d'une fiche ;
 *  - OngletsTel        : onglets d'une fiche en carrousel (flèches, points, liste) ;
 *  - BarreBasseSA      : Accueil, Super events, Animations, Pros, Menu.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Ico } from '@/lib/proicons'
import { CHARTE_PRO as C } from '@/lib/charte'
import { boutonOrange, carteBlanche, ENCRE, GRIS, VERT, TEINTE_SUPER, TEINTE_ANIM, type Teinte } from '@/components/pro/CarrouselOrange'
import { Fenetre, JouerDemo, type StationJeu } from './AccesSuperAdmin'

export { TEINTE_SUPER, TEINTE_ANIM }
export type { Teinte }

/* CODE COULEUR (Romain, 11/12 : « très peu de pictos, très peu de couleurs ») : constant sur tous les écrans.
   bleu = animations, orange = super events, vert = en ligne / payé / gagné, ambre = à venir / en attente,
   rouge = alerte / suppression, marine = neutre. Jamais de violet. */
export const COULEUR = { anim: '#3B5CC4', se: '#C2410C', vert: VERT, ambre: '#B45309', rouge: '#C62F2F', marine: ENCRE } as const
export const TEINTE_MARINE: Teinte = { c1: '#1B3A5C', c2: '#2F5480' }
export const TEINTE_VERT: Teinte = { c1: '#15803D', c2: '#1FA055' }

/** Couleur d'une action d'après sa clé : la même action a la même couleur partout. */
const COULEUR_ACTION: Record<string, string> = {
  'vue-participant': COULEUR.anim, joueurs: COULEUR.anim, animations: COULEUR.anim, participants: COULEUR.anim,
  'vue-pro': COULEUR.marine, pros: COULEUR.marine, qr: COULEUR.marine, dupliquer: COULEUR.marine, organisateur: COULEUR.marine,
  jouer: COULEUR.vert, gagnants: COULEUR.vert, partenaires: COULEUR.vert,
  lots: COULEUR.ambre, demandes: COULEUR.ambre,
  carte: COULEUR.se, stations: COULEUR.se, 'fiche-complete': COULEUR.se, modele: COULEUR.se,
}
export const couleurAction = (cle: string, defaut: string): string => COULEUR_ACTION[cle] ?? (cle.indexOf('se-') === 0 ? COULEUR.se : defaut)
const fond = (c: string) => c + '1F'

export const LARGEUR_TEL = 700

/** Vrai sur téléphone (≤ 700 px). Le dashboard n'est rendu que dans le navigateur (GardeSA). */
export function useTelephone(max: number = LARGEUR_TEL): boolean {
  const [tel, setTel] = useState<boolean>(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(`(max-width:${max}px)`).matches)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const m = window.matchMedia(`(max-width:${max}px)`)
    const maj = () => setTel(m.matches)
    maj()
    /* Safari < 14 : addListener. */
    if (m.addEventListener) m.addEventListener('change', maj); else m.addListener(maj)
    return () => { if (m.removeEventListener) m.removeEventListener('change', maj); else m.removeListener(maj) }
  }, [max])
  return tel
}

const nombre = (v: number) => v.toLocaleString('fr-FR').replace(/ /g, ' ')
const fondClair = (t: Teinte) => t.c1 + '14'

/* ── Puce d'état (celle des lignes de l'accueil pro) ─────────────────────────── */

export type Ton = 'vert' | 'teinte' | 'gris' | 'ambre' | 'rouge'
export interface Etat { lbl: string; ton: Ton }

export function PuceEtat({ etat, teinte = TEINTE_SUPER }: { etat: Etat; teinte?: Teinte }) {
  const s: Record<Ton, [string, string]> = {
    vert: ['#DCF5E6', VERT], teinte: [fondClair(teinte), teinte.c1], gris: ['#E3E9F2', ENCRE], ambre: ['#FEF3C7', '#92400E'], rouge: ['#FDE4E4', COULEUR.rouge],
  }
  const [f, couleur] = s[etat.ton]
  return (
    <span data-etat={etat.ton} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none', fontSize: 13, fontWeight: 800, borderRadius: 99, padding: '3px 10px', background: f, color: couleur, whiteSpace: 'nowrap' }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: couleur }} />{etat.lbl}
    </span>
  )
}

/* ── Grand chiffre ───────────────────────────────────────────────────────────── */

/** Un chiffre réel en grand. `n` nul = pas encore lu : « … », jamais un 0 à la place d'un inconnu. */
export function GrandChiffre({ label, n, sous, teinte = TEINTE_SUPER }: { label: string; n: number | string | null | undefined; sous?: string; teinte?: Teinte }) {
  return (
    <div data-grand-chiffre style={{ ...carteBlanche, border: `2px solid ${teinte.c1}` }}>
      <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '.07em', textTransform: 'uppercase', color: GRIS }}>{label}</div>
      <div style={{ fontSize: 46, fontWeight: 900, lineHeight: 1, color: teinte.c1, margin: '4px 0', fontVariantNumeric: 'tabular-nums' }}>{n == null ? '…' : typeof n === 'number' ? nombre(n) : n}</div>
      {sous && <div style={{ fontSize: 14, color: GRIS }}>{sous}</div>}
    </div>
  )
}

/* ── Tuile de chiffre et mini-barre ──────────────────────────────────────────── */

export interface ChiffreTel { n: number | string | null | undefined; lbl: string; icone?: string; couleur?: string; /** La tuile ouvre la liste qu'elle compte. */ onClick?: () => void }

/** Un chiffre clé dans une tuile de couleur, avec son pictogramme. `onClick` : la tuile ouvre la liste. */
export function TuileChiffre({ c, defaut = COULEUR.marine, onClick, sous, grand }: { c: ChiffreTel; defaut?: string; onClick?: () => void; sous?: string; grand?: boolean }) {
  const couleur = c.couleur ?? defaut
  const contenu = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {c.icone && <span aria-hidden style={{ flex: 'none', width: grand ? 32 : 26, height: grand ? 32 : 26, borderRadius: 9, background: '#fff', color: couleur, display: 'grid', placeItems: 'center' }}><Ico k={c.icone} size={grand ? 18 : 15} /></span>}
        <b style={{ fontSize: grand ? 26 : 20, fontWeight: 900, lineHeight: 1, color: couleur, fontVariantNumeric: 'tabular-nums', minWidth: 0, overflowWrap: 'anywhere' }}>{c.n == null ? '…' : typeof c.n === 'number' ? nombre(c.n) : c.n}</b>
      </span>
      <span style={{ display: 'block', fontSize: 13, fontWeight: 800, color: ENCRE, marginTop: 4, lineHeight: 1.15 }}>{c.lbl}</span>
      {sous && <span style={{ display: 'block', fontSize: 13, color: GRIS, lineHeight: 1.15, marginTop: 1 }}>{sous}</span>}
    </>
  )
  const st: CSSProperties = { display: 'block', minWidth: 0, textAlign: 'left', border: 0, borderRadius: 14, padding: grand ? '10px 10px' : '8px 7px', background: fond(couleur), fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' }
  const clic = onClick ?? c.onClick
  if (clic) return <button type="button" data-chiffre={c.lbl} aria-label={`${c.n == null ? '' : c.n} ${c.lbl}, voir la liste`} onClick={clic} style={{ ...st, cursor: 'pointer' }}>{contenu}</button>
  return <div data-chiffre={c.lbl} style={st}>{contenu}</div>
}

/** Rangée de tuiles : un chiffre non lu (null ou undefined) n'est pas affiché. */
export function TuilesChiffres({ chiffres, defaut, colonnes }: { chiffres: ChiffreTel[]; defaut?: string; colonnes?: number }) {
  const lus = chiffres.filter(c => c.n != null)
  if (lus.length === 0) return null
  return (
    <div data-chiffres-carte style={{ display: 'grid', gridTemplateColumns: `repeat(${colonnes ?? Math.min(lus.length, 4)},minmax(0,1fr))`, gap: 6, marginTop: 10 }}>
      {lus.map(c => <TuileChiffre key={c.lbl} c={c} defaut={defaut} />)}
    </div>
  )
}

/** D'où viennent les passages : QR papier (marine) et lien digital (bleu), en une barre. Rien si aucun passage. */
export function MiniBarreQr({ papier, digital }: { papier: number; digital: number }) {
  const t = papier + digital
  if (!t) return null
  const pp = Math.round((papier / t) * 100)
  return (
    <div data-barre-qr style={{ marginTop: 8 }}>
      <div aria-hidden style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', background: '#E2E7EE' }}>
        <span style={{ width: `${pp}%`, background: COULEUR.marine }} /><span style={{ flex: 1, background: COULEUR.anim }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontWeight: 800, marginTop: 3 }}>
        <span style={{ color: COULEUR.marine }}>QR papier {nombre(papier)} · {pp} %</span>
        <span style={{ color: COULEUR.anim }}>Digital {nombre(digital)} · {100 - pp} %</span>
      </div>
    </div>
  )
}

/* ── Ligne simple ────────────────────────────────────────────────────────────── */

export function LigneTel({ icone, visuel, titre, sous, etat, chiffre, unite, onClick, teinte = TEINTE_SUPER, attribut, couleur }: {
  icone?: string
  visuel?: ReactNode
  titre: string
  sous?: string
  etat?: Etat
  chiffre?: number | string | null
  unite?: string
  onClick: () => void
  teinte?: Teinte
  attribut?: string
  /** Couleur du pictogramme et du chiffre (code couleur) ; sinon la teinte de l'écran. */
  couleur?: string
}) {
  const c = couleur ?? teinte.c1
  return (
    <button type="button" onClick={onClick} {...(attribut ? { [attribut]: '' } : {})} data-ligne-tel
      style={{ ...carteBlanche, width: '100%', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, padding: '10px 12px', textAlign: 'left', fontFamily: 'inherit', color: ENCRE, cursor: 'pointer', boxSizing: 'border-box' }}>
      {visuel ?? <span style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: fond(c), color: c, display: 'grid', placeItems: 'center' }}><Ico k={icone ?? 'chevronRight'} size={22} /></span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 16, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{titre}</b>
        {sous && <span style={{ display: 'block', fontSize: 13, color: GRIS, marginTop: 1 }}>{sous}</span>}
        {etat && <span style={{ display: 'block', marginTop: 3 }}><PuceEtat etat={etat} teinte={teinte} /></span>}
      </span>
      {chiffre != null
        ? <span style={{ flex: 'none', textAlign: 'right', fontWeight: 900, fontSize: 22, fontVariantNumeric: 'tabular-nums', color: c }}>{typeof chiffre === 'number' ? nombre(chiffre) : chiffre}{unite && <small style={{ display: 'block', fontSize: 13, color: GRIS, fontWeight: 700 }}>{unite}</small>}</span>
        : <span aria-hidden style={{ flex: 'none', color: c, display: 'inline-flex' }}><Ico k="chevronRight" size={20} /></span>}
    </button>
  )
}

/** Bouton pilule principal (celui du pied des écrans pro), à la teinte de l'écran. */
export function Pilule({ children, onClick, href, teinte = TEINTE_SUPER, secondaire, attribut, style }: {
  children: ReactNode; onClick?: () => void; href?: string; teinte?: Teinte; secondaire?: boolean; attribut?: string; style?: CSSProperties
}) {
  const s = { ...boutonOrange(!!secondaire, teinte), ...style } as CSSProperties
  const a = attribut ? { [attribut]: '' } : {}
  if (href) return <Link href={href} style={s} {...a}>{children}</Link>
  return <button type="button" onClick={onClick} style={s} {...a}>{children}</button>
}

/* ── Actions ─────────────────────────────────────────────────────────────────── */

export interface ActionTel {
  cle: string
  icone: string
  label: string
  href?: string
  /** Ouvre dans un nouvel onglet (vues participant et pro). */
  externe?: boolean
  onClick?: () => void
  /** Rendu propre (« Jouer (démo) » porte son choix de station) : reçoit la classe et la couleur à appliquer. */
  rendu?: (className: string, style: CSSProperties) => ReactNode
  /** Couleur du pictogramme ; sinon celle de la clé (couleurAction). */
  couleur?: string
}

/* Le pictogramme de chaque action est dans une pastille de sa couleur (CSS .sa-ct-rap svg, .sa-ct-tuile svg). */
function BoutonAction({ a, className, apres, defaut }: { a: ActionTel; className: string; apres?: () => void; defaut: string }) {
  const c = a.couleur ?? couleurAction(a.cle, defaut)
  const st = { ['--ct' as string]: c, ['--ctf' as string]: fond(c) } as CSSProperties
  if (a.rendu) return <>{a.rendu(className, st)}</>
  const contenu = <><Ico k={a.icone} size={18} /><span>{a.label}</span></>
  if (a.href) {
    return <a className={className} style={st} data-action={a.cle} href={a.href} onClick={apres} {...(a.externe ? { target: '_blank', rel: 'noreferrer' } : {})}>{contenu}</a>
  }
  return <button type="button" className={className} style={st} data-action={a.cle} onClick={() => { if (apres) apres(); if (a.onClick) a.onClick() }}>{contenu}</button>
}

/** Feuille du bas : toutes les autres actions, en tuiles de 52 px sur deux colonnes. */
export function FeuilleActions({ titre, actions, fermer, teinte = TEINTE_SUPER, attribut = 'data-feuille-plus' }: {
  titre: string; actions: ActionTel[]; fermer: () => void; teinte?: Teinte; attribut?: string
}) {
  return (
    <Fenetre titre={titre} fermer={fermer} attribut="data-feuille-fermer">
      <div className="sa-ct-feuille" {...{ [attribut]: '' }} style={{ ['--ct' as string]: teinte.c1 } as CSSProperties}>
        {actions.map(a => <BoutonAction key={a.cle} a={a} className="sa-ct-tuile" apres={a.rendu ? undefined : fermer} defaut={teinte.c1} />)}
      </div>
    </Fenetre>
  )
}

/** Les quatre accès d'un super event (les mêmes que ActionsSuperEvent) : Vue participant, Vue pro, Jouer (démo), Carte. */
export function accesSuperEvent(seId: string, proId: string | null | undefined, stations: StationJeu[]): ActionTel[] {
  const q = encodeURIComponent(seId)
  const l: ActionTel[] = [{ cle: 'vue-participant', icone: 'users', label: 'Vue participant', href: `/se/${q}`, externe: true }]
  if (proId) l.push({ cle: 'vue-pro', icone: 'building', label: 'Vue pro', href: `/pro/super?pro=${encodeURIComponent(proId)}&se=${q}`, externe: true })
  if (stations.length > 0) l.push({ cle: 'jouer', icone: 'game', label: 'Jouer (démo)', rendu: (cn, st) => <JouerDemo stations={stations} className={cn} style={st} /> })
  l.push({ cle: 'carte', icone: 'pin', label: 'Carte', href: `/dashboard/nds-carte?se=${q}` })
  return l
}

/* ── Carte de liste ──────────────────────────────────────────────────────────── */

/**
 * La carte d'un super event ou d'un pro, comme une carte de l'espace pro : visuel, nom, dates, puce d'état,
 * UNE ligne de chiffres, UN bouton « Ouvrir », trois accès au plus, et « Plus » pour tout le reste.
 */
export function CarteTel({ attributs, visuel, nom, sous, etats, chiffres, barre, ouvrir, rapides, plus, titrePlus, teinte = TEINTE_SUPER, children, detail }: {
  attributs?: Record<string, string>
  visuel: ReactNode
  nom: string
  sous?: string
  etats?: Etat[]
  /** Chiffres clés en tuiles de couleur. Un chiffre non lu (null ou undefined) n'est pas affiché. */
  chiffres: ChiffreTel[]
  /** Passages par QR papier et par lien digital, si lus. */
  barre?: { papier: number; digital: number } | null
  ouvrir?: { label: string; onClick: () => void }
  rapides: ActionTel[]
  plus: ActionTel[]
  titrePlus: string
  teinte?: Teinte
  /** Alerte au-dessus du bouton. */
  children?: ReactNode
  /** Détail déplié sous les accès (stations, animations). */
  detail?: ReactNode
}) {
  const [feuille, setFeuille] = useState(false)
  return (
    <div {...attributs} data-carte-tel className="sa-ct" style={{ ...carteBlanche, padding: 12, marginBottom: 12, color: ENCRE, ['--ct' as string]: teinte.c1 } as CSSProperties}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        {visuel}
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 17, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{nom}</b>
          {sous && <span style={{ display: 'block', fontSize: 13, color: GRIS, marginTop: 2 }}>{sous}</span>}
        </div>
        {etats && etats.length > 0 && <span style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>{etats.map(e => <PuceEtat key={e.lbl} etat={e} teinte={teinte} />)}</span>}
      </div>
      <TuilesChiffres chiffres={chiffres} defaut={teinte.c1} />
      {barre && <MiniBarreQr papier={barre.papier} digital={barre.digital} />}
      {children}
      {ouvrir && (
        <button type="button" data-ouvrir-fiche onClick={ouvrir.onClick} style={{ ...boutonOrange(false, teinte), width: '100%', minHeight: 48, marginTop: 12 } as CSSProperties}>{ouvrir.label}</button>
      )}
      <div className="sa-ct-rapides" data-actions-rapides>
        {rapides.slice(0, 3).map(a => <BoutonAction key={a.cle} a={a} className="sa-ct-rap" defaut={teinte.c1} />)}
        {plus.length > 0 && (
          <button type="button" className="sa-ct-rap" data-plus aria-haspopup="dialog" onClick={() => setFeuille(true)} style={{ ['--ct' as string]: COULEUR.marine, ['--ctf' as string]: fond(COULEUR.marine) } as CSSProperties}><Ico k="more" size={18} /><span>Plus</span></button>
        )}
      </div>
      {detail}
      {feuille && <FeuilleActions titre={titrePlus} actions={plus} fermer={() => setFeuille(false)} teinte={teinte} />}
    </div>
  )
}

/* ── En-tête de fiche ────────────────────────────────────────────────────────── */

/** En-tête compact d'une fiche (≤ 90 px) : visuel, nom, deux lignes courtes, « Accès » et fermer. */
export function HeroFiche({ teinte = TEINTE_SUPER, visuel, titre, lignes, acces, titreAcces = 'Accès', fermer, attribut, etat }: {
  teinte?: Teinte
  visuel: ReactNode
  titre: string
  lignes: ReactNode[]
  acces: ActionTel[]
  titreAcces?: string
  fermer: () => void
  attribut?: string
  /** État en puce de couleur, à côté de la première ligne. */
  etat?: Etat
}) {
  const [feuille, setFeuille] = useState(false)
  const rond: CSSProperties = { flex: 'none', width: 44, height: 44, borderRadius: 22, border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }
  return (
    <div data-hero-fiche {...(attribut ? { [attribut]: '' } : {})}
      style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px 12px', color: '#fff', borderRadius: '0 0 22px 22px', background: `linear-gradient(135deg, ${teinte.c1}, ${teinte.c2})` }}>
      {visuel}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{titre}</div>
        {lignes.filter(Boolean).map((l, i) => (
          <div key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, fontSize: 13, fontWeight: 600, marginTop: 3, lineHeight: 1.2 }}>
            <span>{l}</span>{i === 0 && etat && <PuceEtat etat={etat} teinte={teinte} />}
          </div>
        ))}
      </div>
      {acces.length > 0 && (
        <button type="button" data-acces-fiche aria-label={titreAcces} aria-haspopup="dialog" onClick={() => setFeuille(true)} style={{ ...rond, background: '#fff', color: teinte.c1 }}><Ico k="more" size={22} /></button>
      )}
      <button type="button" aria-label="Fermer" onClick={fermer} style={{ ...rond, background: 'rgba(255,255,255,.22)', color: '#fff', fontSize: 22, lineHeight: 1 }}>×</button>
      {feuille && <FeuilleActions titre={titreAcces} actions={acces} fermer={() => setFeuille(false)} teinte={teinte} attribut="data-feuille-acces" />}
    </div>
  )
}

/* ── Onglets d'une fiche ─────────────────────────────────────────────────────── */

export interface OngletTel { id: string; label: string; badge?: number; icone?: string }

/* Un pictogramme par onglet de fiche (clé = identifiant de l'onglet), pour toutes les fiches. */
const ICONE_ONGLET: Record<string, string> = {
  apercu: 'chart', infos: 'file', jeu: 'game', stations: 'pin', joueurs: 'users', participants: 'users', lots: 'gift', pros: 'building',
  qr: 'scan', rapports: 'receipt', outils: 'settings', stats: 'chart', export: 'download', events: 'calendar', gagne: 'star', se: 'ticket',
  crm: 'users', contacts: 'users', bons: 'receipt', factures: 'receipt', droits: 'settings', historique: 'clock', diffusion: 'link',
}
const iconeOnglet = (t: OngletTel) => t.icone ?? ICONE_ONGLET[t.id] ?? (t.id.indexOf('c-') === 0 ? ICONE_ONGLET[t.id.slice(2)] : undefined) ?? 'list'
const pastille = (taille: number): CSSProperties => ({ flex: 'none', width: taille, height: taille, borderRadius: Math.round(taille / 3), background: 'var(--sa-accent)', color: '#fff', display: 'grid', placeItems: 'center' })

/** Onglets en carrousel : flèches de 44 px, nom de l'onglet (un toucher ouvre la liste), points. */
export function OngletsTel({ tabs, active, onSelect }: { tabs: OngletTel[]; active: string; onSelect: (id: string) => void }) {
  const [liste, setListe] = useState(false)
  const i = Math.max(0, tabs.findIndex(t => t.id === active))
  const t = tabs[i]
  if (!t) return null
  const fleche = (actif: boolean): CSSProperties => ({ flex: 'none', width: 44, height: 44, border: 0, background: 'none', fontSize: 24, fontWeight: 900, color: actif ? 'var(--sa-accent)' : '#B8C0CC', cursor: actif ? 'pointer' : 'default', fontFamily: 'inherit' })
  return (
    <div data-onglets-tel style={{ flexShrink: 0, background: 'var(--sa-card)', borderBottom: '1px solid var(--sa-border)', padding: '2px 6px 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button type="button" aria-label="Onglet précédent" data-onglet-precedent disabled={i === 0} onClick={() => onSelect(tabs[i - 1].id)} style={fleche(i > 0)}>‹</button>
        <button type="button" data-onglet-liste aria-haspopup="dialog" aria-label={`${t.label}, onglet ${i + 1} sur ${tabs.length}. Voir tous les onglets`} onClick={() => setListe(true)}
          style={{ flex: 1, minWidth: 0, minHeight: 44, border: 0, background: 'none', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--sa-text)' }}>
          <span aria-hidden style={pastille(30)}><Ico k={iconeOnglet(t)} size={17} /></span>
          <b style={{ fontSize: 16, fontWeight: 900, overflowWrap: 'anywhere' }}>{t.label}</b>
          {t.badge !== undefined && t.badge > 0 && <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--sa-accent)' }}>{t.badge}</span>}
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--sa-muted)', whiteSpace: 'nowrap' }}>{i + 1}/{tabs.length}</span>
        </button>
        <button type="button" aria-label="Onglet suivant" data-onglet-suivant disabled={i === tabs.length - 1} onClick={() => onSelect(tabs[i + 1].id)} style={fleche(i < tabs.length - 1)}>›</button>
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'center', gap: 5 }}>
        {tabs.map((x, k) => <span key={x.id} style={{ height: 7, width: k === i ? 20 : 7, borderRadius: 7, background: k === i ? 'var(--sa-accent)' : '#D1D5DB', transition: 'width .2s' }} />)}
      </div>
      {liste && (
        <Fenetre titre="Onglets" fermer={() => setListe(false)} attribut="data-feuille-fermer">
          <div data-liste-onglets style={{ display: 'grid', gap: 6 }}>
            {tabs.map(x => (
              <button key={x.id} type="button" data-onglet={x.id} aria-current={x.id === t.id} onClick={() => { setListe(false); onSelect(x.id) }}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48, padding: '6px 14px', borderRadius: 14, fontFamily: 'inherit', fontSize: 15, fontWeight: 800, cursor: 'pointer', textAlign: 'left',
                  border: x.id === t.id ? '2px solid var(--sa-accent)' : '1.5px solid #E2E7EE', background: '#fff', color: x.id === t.id ? 'var(--sa-accent)' : ENCRE }}>
                <span aria-hidden style={pastille(32)}><Ico k={iconeOnglet(x)} size={18} /></span>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{x.label}</span>
                {x.badge !== undefined && x.badge > 0 && <span style={{ flex: 'none', fontSize: 14, fontWeight: 800, color: 'var(--sa-accent)' }}>{x.badge}</span>}
              </button>
            ))}
          </div>
        </Fenetre>
      )}
    </div>
  )
}

/* ── Barre du bas ────────────────────────────────────────────────────────────── */

/* Ordre du produit : l'Animation est le cœur, le Super Event vient ensuite (accueil d'origine : « Animations »
   puis « Super Events »). Chaque entrée garde sa couleur : bleu animations, orange super events, marine neutre. */
const NAV_BAS: { cle: string; label: string; icone: string; href: string; couleur: string }[] = [
  { cle: 'accueil', label: 'Accueil', icone: 'home', href: '/dashboard', couleur: COULEUR.marine },
  { cle: 'events', label: 'Animations', icone: 'calendar', href: '/dashboard/events', couleur: COULEUR.anim },
  { cle: 'super-events', label: 'Super events', icone: 'star', href: '/dashboard/super-events', couleur: COULEUR.se },
  { cle: 'pros', label: 'Pros', icone: 'building', href: '/dashboard/pros', couleur: COULEUR.marine },
]

/** Barre du bas du Super Admin sur téléphone, comme celle de l'espace pro. « Menu » ouvre le menu complet. */
export function BarreBasseSA({ onMenu }: { onMenu: () => void }) {
  const chemin = usePathname() || ''
  const actif = (href: string) => (href === '/dashboard' ? chemin === '/dashboard' : chemin === href || chemin.indexOf(href + '/') === 0)
  const item = (on: boolean): CSSProperties => ({
    flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '9px 2px 8px', minHeight: 56, boxSizing: 'border-box',
    textDecoration: 'none', border: 0, background: 'none', fontFamily: 'inherit', cursor: 'pointer', color: on ? C.accentFonce : C.attenue,
  })
  const lib: CSSProperties = { fontSize: 13, fontWeight: 800, lineHeight: 1.1, textAlign: 'center', letterSpacing: '-.02em' }
  return (
    <nav className="sa-barre-basse" data-barre-sa aria-label="Navigation principale">
      {NAV_BAS.map(n => {
        const on = actif(n.href)
        return (
          <Link key={n.cle} href={n.href} data-nav={n.cle} aria-current={on ? 'page' : undefined} style={{ ...item(on), color: on ? n.couleur : C.attenue }}>
            <span style={{ color: on ? '#fff' : n.couleur, background: on ? n.couleur : fond(n.couleur), display: 'grid', placeItems: 'center', width: 40, height: 28, borderRadius: 14 }}><Ico k={n.icone} size={19} /></span>
            <span style={lib}>{n.label}</span>
          </Link>
        )
      })}
      <button type="button" data-nav="menu" onClick={onMenu} style={item(false)}>
        <span style={{ color: COULEUR.marine, background: fond(COULEUR.marine), display: 'grid', placeItems: 'center', width: 40, height: 28, borderRadius: 14 }}><Ico k="list" size={19} /></span>
        <span style={lib}>Menu</span>
      </button>
    </nav>
  )
}
