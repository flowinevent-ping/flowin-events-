'use client'

import { useState } from 'react'
import { libelleModule } from '@/lib/operations'
import { Ico, IcoModule } from '@/lib/proicons'
import { ACCENT_SUPER, ACCENT_ANIM } from '@/lib/charte'
import { OngletsTel, useTelephone } from './SaMobile'

/* ── KPI Card ── */
interface KpiProps {
  label: string
  value: string | number
  trend?: 'up' | 'down' | 'flat'
  sub?: string
}
/** Cellule d'en-tete de tableau triable, fleche ▲▼ -- meme comportement partout,
 * demande explicite de Romain (31/08) : une seule page l'avait avant ce composant. */
export function SortableTh<C extends string>({
  col, label, tri, onSort, style,
}: {
  col: C
  label: string
  tri: { col: C; asc: boolean }
  onSort: (col: C) => void
  style?: React.CSSProperties
}) {
  return (
    <th
      style={{ textAlign: 'left', cursor: 'pointer', userSelect: 'none', fontSize: 11, fontWeight: 700, color: 'var(--sa-muted)', textTransform: 'uppercase', letterSpacing: '.04em', padding: '8px 10px', ...style }}
      onClick={() => onSort(col)}
    >
      {label}{tri.col === col ? (tri.asc ? ' ▲' : ' ▼') : ''}
    </th>
  )
}

/** Hook de tri generique -- meme etat et meme logique de bascule partout. */
export function useTri<C extends string>(defaut: C) {
  const [tri, setTri] = useState<{ col: C; asc: boolean }>({ col: defaut, asc: false })
  const onSort = (col: C) => setTri(t => (t.col === col ? { col, asc: !t.asc } : { col, asc: true }))
  return { tri, onSort }
}

export function KpiCard({ label, value, trend, sub }: KpiProps) {
  return (
    <div className="sa-kpi">
      <div className="sa-kpi-val">{value}</div>
      <div className="sa-kpi-lbl">{label}</div>
      {sub && <div className="sa-kpi-sub">{sub}</div>}
      {trend === 'up' && <div className="sa-kpi-trend up">↑</div>}
    </div>
  )
}

/* ── Page header ── */
interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="sa-page-header">
      <div>
        <div className="sa-page-title">{title}</div>
        {subtitle && <div className="sa-page-subtitle">{subtitle}</div>}
      </div>
      {actions && <div className="sa-page-actions">{actions}</div>}
    </div>
  )
}

/* ── Search bar ── */
interface SearchBarProps {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}
export function SearchBar({ value, onChange, placeholder = 'Rechercher…' }: SearchBarProps) {
  return (
    <div className="sa-filter-bar">
      <div className="sa-filter-search">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      </div>
    </div>
  )
}

/* ── Status chip ── */
export function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    live: 'live', upcoming: 'warn', past: 'muted',
  }
  /* Libelles en francais (11/12) : « past » s affichait tel quel. */
  const libelle: Record<string, string> = { live: 'En cours', upcoming: 'À venir', past: 'Terminé', pending: 'En attente', draft: 'Brouillon' }
  return <span className={`sa-chip ${map[status] ?? ''}`}>{libelle[status] ?? status}</span>
}

/* ── Module chip ── */
/* FAMILLE A : la pastille affichait l identifiant brut (« nds2026 »). Libelle
   et icone viennent de lib/operations.ts, source unique. */
export function ModuleChip({ module }: { module: string }) {
  return <span className="sa-chip accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><IcoModule module={module} size={11} /> {libelleModule(module)}</span>
}

/* ── Type chip (Super event / Event) ── */
/* Romain (20/09) : « il y a des pro, des events, super events... ce n'est pas
   logique, les informations sont melangees » sur le kanban accueil, puis
   « cette vignette est moche » sur la 1ere version (icone + gras 800 +
   police 10.5, incoherente a cote des autres chips de la carte). Reprend
   maintenant EXACTEMENT le style deja approuve de BlocOperation
   (components/operations/BlocsOperations.tsx) pour la meme distinction
   Super event/Event -- meme police 9.5, meme letter-spacing, pas d'icone --
   au lieu d'inventer un nouveau look. */
export function TypeChip({ estSuper }: { estSuper: boolean }) {
  const accent = estSuper ? ACCENT_SUPER : ACCENT_ANIM
  return (
    <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', color: accent, background: `${accent}17`, borderRadius: 99, padding: '3px 8px' }}>
      {estSuper ? 'Super event' : 'Animation'}
    </span>
  )
}

/* ── Empty state ── */
/* Pictogrammes au trait plutot qu emojis (demande Romain) : `icon` est une
   cle d icone de lib/proicons (file, list, ticket...). */
export function EmptyState({ icon = 'list', title = 'Aucun résultat', desc = '' }: { icon?: string; title?: string; desc?: string }) {
  return (
    <div className="sa-empty">
      <div className="sa-empty-icon" style={{ color: 'var(--sa-muted)' }}><Ico k={icon} size={30} /></div>
      <div className="sa-empty-title">{title}</div>
      {desc && <div className="sa-empty-desc">{desc}</div>}
    </div>
  )
}

/* ── Drawer tabs ── */
interface Tab { id: string; label: string; badge?: number }
interface DrawerTabsProps {
  tabs: Tab[]
  active: string
  onSelect: (id: string) => void
}
export function DrawerTabs({ tabs, active, onSelect }: DrawerTabsProps) {
  /* Téléphone (11/12) : les onglets d'une fiche deviennent un carrousel (flèches, points, liste). */
  const tel = useTelephone()
  if (tel) return <OngletsTel tabs={tabs} active={active} onSelect={onSelect} />
  return (
    <div className="sa-drawer-tabs">
      {tabs.map(t => (
        <button
          key={t.id}
          className={`sa-drawer-tab${active === t.id ? ' active' : ''}`}
          onClick={() => onSelect(t.id)}
        >
          {t.label}
          {t.badge !== undefined && t.badge > 0 && (
            <span className="sa-tab-badge">{t.badge}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/* ── Field row (lecture) ── */
export function FieldRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="sa-field-row">
      <div className="sa-field-label">{label}</div>
      <div className="sa-field-value">{value ?? '-'}</div>
    </div>
  )
}

/* ── Section header ── */
export function SectionHeader({ children }: { children: React.ReactNode }) {
  return <div className="sa-section-h">{children}</div>
}
