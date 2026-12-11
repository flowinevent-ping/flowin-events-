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

export type Ton = 'vert' | 'teinte' | 'gris' | 'ambre'
export interface Etat { lbl: string; ton: Ton }

export function PuceEtat({ etat, teinte = TEINTE_SUPER }: { etat: Etat; teinte?: Teinte }) {
  const s: Record<Ton, [string, string]> = {
    vert: ['#E3F3EC', VERT], teinte: [fondClair(teinte), teinte.c1], gris: ['#EEF1F5', GRIS], ambre: ['#FEF3C7', '#92400E'],
  }
  const [fond, couleur] = s[etat.ton]
  return <span data-etat={etat.ton} style={{ display: 'inline-block', flex: 'none', fontSize: 13, fontWeight: 800, borderRadius: 99, padding: '2px 10px', background: fond, color: couleur, whiteSpace: 'nowrap' }}>{etat.lbl}</span>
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

/* ── Ligne simple ────────────────────────────────────────────────────────────── */

export function LigneTel({ icone, visuel, titre, sous, etat, chiffre, unite, onClick, teinte = TEINTE_SUPER, attribut }: {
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
}) {
  return (
    <button type="button" onClick={onClick} {...(attribut ? { [attribut]: '' } : {})} data-ligne-tel
      style={{ ...carteBlanche, width: '100%', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, padding: '10px 12px', textAlign: 'left', fontFamily: 'inherit', color: ENCRE, cursor: 'pointer', boxSizing: 'border-box' }}>
      {visuel ?? <span style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: fondClair(teinte), color: teinte.c1, display: 'grid', placeItems: 'center' }}><Ico k={icone ?? 'chevronRight'} size={22} /></span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 16, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{titre}</b>
        {sous && <span style={{ display: 'block', fontSize: 13, color: GRIS, marginTop: 1 }}>{sous}</span>}
        {etat && <span style={{ display: 'block', marginTop: 3 }}><PuceEtat etat={etat} teinte={teinte} /></span>}
      </span>
      {chiffre != null
        ? <span style={{ flex: 'none', textAlign: 'right', fontWeight: 900, fontSize: 22, fontVariantNumeric: 'tabular-nums' }}>{typeof chiffre === 'number' ? nombre(chiffre) : chiffre}{unite && <small style={{ display: 'block', fontSize: 13, color: GRIS, fontWeight: 700 }}>{unite}</small>}</span>
        : <span aria-hidden style={{ flex: 'none', color: '#9AA5B4', display: 'inline-flex' }}><Ico k="chevronRight" size={20} /></span>}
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
  /** Rendu propre (« Jouer (démo) » porte son choix de station) : reçoit la classe à appliquer. */
  rendu?: (className: string) => ReactNode
}

function BoutonAction({ a, className, apres }: { a: ActionTel; className: string; apres?: () => void }) {
  if (a.rendu) return <>{a.rendu(className)}</>
  const contenu = <><Ico k={a.icone} size={18} /><span>{a.label}</span></>
  if (a.href) {
    return <a className={className} data-action={a.cle} href={a.href} onClick={apres} {...(a.externe ? { target: '_blank', rel: 'noreferrer' } : {})}>{contenu}</a>
  }
  return <button type="button" className={className} data-action={a.cle} onClick={() => { if (apres) apres(); if (a.onClick) a.onClick() }}>{contenu}</button>
}

/** Feuille du bas : toutes les autres actions, en tuiles de 52 px sur deux colonnes. */
export function FeuilleActions({ titre, actions, fermer, teinte = TEINTE_SUPER, attribut = 'data-feuille-plus' }: {
  titre: string; actions: ActionTel[]; fermer: () => void; teinte?: Teinte; attribut?: string
}) {
  return (
    <Fenetre titre={titre} fermer={fermer} attribut="data-feuille-fermer">
      <div className="sa-ct-feuille" {...{ [attribut]: '' }} style={{ ['--ct' as string]: teinte.c1 } as CSSProperties}>
        {actions.map(a => <BoutonAction key={a.cle} a={a} className="sa-ct-tuile" apres={a.rendu ? undefined : fermer} />)}
      </div>
    </Fenetre>
  )
}

/** Les quatre accès d'un super event (les mêmes que ActionsSuperEvent) : Vue participant, Vue pro, Jouer (démo), Carte. */
export function accesSuperEvent(seId: string, proId: string | null | undefined, stations: StationJeu[]): ActionTel[] {
  const q = encodeURIComponent(seId)
  const l: ActionTel[] = [{ cle: 'vue-participant', icone: 'users', label: 'Vue participant', href: `/se/${q}`, externe: true }]
  if (proId) l.push({ cle: 'vue-pro', icone: 'building', label: 'Vue pro', href: `/pro/super?pro=${encodeURIComponent(proId)}&se=${q}`, externe: true })
  if (stations.length > 0) l.push({ cle: 'jouer', icone: 'game', label: 'Jouer (démo)', rendu: cn => <JouerDemo stations={stations} className={cn} /> })
  l.push({ cle: 'carte', icone: 'pin', label: 'Carte', href: `/dashboard/nds-carte?se=${q}` })
  return l
}

/* ── Carte de liste ──────────────────────────────────────────────────────────── */

/**
 * La carte d'un super event ou d'un pro, comme une carte de l'espace pro : visuel, nom, dates, puce d'état,
 * UNE ligne de chiffres, UN bouton « Ouvrir », trois accès au plus, et « Plus » pour tout le reste.
 */
export function CarteTel({ attributs, visuel, nom, sous, etats, chiffres, ouvrir, rapides, plus, titrePlus, teinte = TEINTE_SUPER, children, detail }: {
  attributs?: Record<string, string>
  visuel: ReactNode
  nom: string
  sous?: string
  etats?: Etat[]
  /** Un chiffre non lu (null ou undefined) n'est pas affiché. */
  chiffres: { n: number | null | undefined; lbl: string }[]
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
  const lus = chiffres.filter(c => typeof c.n === 'number')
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
      {lus.length > 0 && (
        <div data-chiffres-carte style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 14, rowGap: 2, marginTop: 10 }}>
          {lus.map(c => (
            <span key={c.lbl} data-chiffre={c.lbl} style={{ whiteSpace: 'nowrap' }}>
              <b style={{ fontSize: 24, fontWeight: 900, color: teinte.c1, fontVariantNumeric: 'tabular-nums' }}>{nombre(c.n as number)}</b>
              <span style={{ fontSize: 13, fontWeight: 700, color: GRIS, marginLeft: 4 }}>{c.lbl}</span>
            </span>
          ))}
        </div>
      )}
      {children}
      {ouvrir && (
        <button type="button" data-ouvrir-fiche onClick={ouvrir.onClick} style={{ ...boutonOrange(false, teinte), width: '100%', minHeight: 48, marginTop: 12 } as CSSProperties}>{ouvrir.label}</button>
      )}
      <div className="sa-ct-rapides" data-actions-rapides>
        {rapides.slice(0, 3).map(a => <BoutonAction key={a.cle} a={a} className="sa-ct-rap" />)}
        {plus.length > 0 && (
          <button type="button" className="sa-ct-rap" data-plus aria-haspopup="dialog" onClick={() => setFeuille(true)}><Ico k="more" size={18} /><span>Plus</span></button>
        )}
      </div>
      {detail}
      {feuille && <FeuilleActions titre={titrePlus} actions={plus} fermer={() => setFeuille(false)} teinte={teinte} />}
    </div>
  )
}

/* ── En-tête de fiche ────────────────────────────────────────────────────────── */

/** En-tête compact d'une fiche (≤ 90 px) : visuel, nom, deux lignes courtes, « Accès » et fermer. */
export function HeroFiche({ teinte = TEINTE_SUPER, visuel, titre, lignes, acces, titreAcces = 'Accès', fermer, attribut }: {
  teinte?: Teinte
  visuel: ReactNode
  titre: string
  lignes: (string | null | undefined | false)[]
  acces: ActionTel[]
  titreAcces?: string
  fermer: () => void
  attribut?: string
}) {
  const [feuille, setFeuille] = useState(false)
  const rond: CSSProperties = { flex: 'none', width: 44, height: 44, borderRadius: 22, border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }
  return (
    <div data-hero-fiche {...(attribut ? { [attribut]: '' } : {})}
      style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px 12px', color: '#fff', borderRadius: '0 0 22px 22px', background: `linear-gradient(135deg, ${teinte.c1}, ${teinte.c2})` }}>
      {visuel}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 900, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{titre}</div>
        {lignes.filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: 13, fontWeight: 600, opacity: .96, marginTop: 2, lineHeight: 1.2 }}>{l}</div>)}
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

export interface OngletTel { id: string; label: string; badge?: number }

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
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{x.label}</span>
                {x.badge !== undefined && x.badge > 0 && <span style={{ flex: 'none', fontSize: 14, fontWeight: 800, color: GRIS }}>{x.badge}</span>}
              </button>
            ))}
          </div>
        </Fenetre>
      )}
    </div>
  )
}

/* ── Barre du bas ────────────────────────────────────────────────────────────── */

const NAV_BAS: { cle: string; label: string; icone: string; href: string }[] = [
  { cle: 'accueil', label: 'Accueil', icone: 'home', href: '/dashboard' },
  { cle: 'super-events', label: 'Super events', icone: 'star', href: '/dashboard/super-events' },
  { cle: 'events', label: 'Animations', icone: 'calendar', href: '/dashboard/events' },
  { cle: 'pros', label: 'Pros', icone: 'building', href: '/dashboard/pros' },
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
          <Link key={n.cle} href={n.href} data-nav={n.cle} aria-current={on ? 'page' : undefined} style={item(on)}>
            <span style={{ color: on ? C.accent : C.attenue, display: 'inline-flex' }}><Ico k={n.icone} size={22} /></span>
            <span style={lib}>{n.label}</span>
          </Link>
        )
      })}
      <button type="button" data-nav="menu" onClick={onMenu} style={item(false)}>
        <span style={{ display: 'inline-flex' }}><Ico k="list" size={22} /></span>
        <span style={lib}>Menu</span>
      </button>
    </nav>
  )
}
