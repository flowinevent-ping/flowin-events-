'use client'

/**
 * Kanban lisible sur telephone (Romain, 11/12) : sous 900 px, les colonnes « En cours / A venir /
 * Termine » deviennent trois onglets de 44 px et une liste verticale de cartes pleine largeur.
 * L onglet ouvert au depart est le premier qui contient quelque chose. Sur ordinateur, les trois
 * colonnes restent cote a cote (styles .sa-kan* et .sa-kc* dans app/dashboard/globals.css).
 */
import { useState } from 'react'

export interface ColonneKanban<T extends string> { cle: T; titre: string; n: number }

/** Onglet actif : celui choisi, sinon le premier non vide. */
export function useOngletKanban<T extends string>(colonnes: ColonneKanban<T>[]): [T, (c: T) => void] {
  const [choisi, setChoisi] = useState<T | null>(null)
  const defaut = (colonnes.find(c => c.n > 0) ?? colonnes[0]).cle
  return [choisi ?? defaut, setChoisi]
}

export function OngletsKanban<T extends string>({ colonnes, actif, onChange }: { colonnes: ColonneKanban<T>[]; actif: T; onChange: (c: T) => void }) {
  return (
    <div className="sa-kan-onglets" role="tablist" aria-label="État">
      {colonnes.map(c => (
        <button key={c.cle} type="button" role="tab" data-onglet-kanban={c.cle} aria-selected={c.cle === actif}
          className="sa-kan-onglet" onClick={() => onChange(c.cle)}>
          {c.titre} <span className="n">({c.n})</span>
        </button>
      ))}
    </div>
  )
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
function decoupe(s?: string | null): { a: number; m: number; j: number } | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ''))
  if (!r) return null
  const m = Number(r[2])
  if (m < 1 || m > 12) return null
  return { a: Number(r[1]), m, j: Number(r[3]) }
}
const jour = (j: number) => (j === 1 ? '1er' : String(j))

/** Periode en francais : « 9 → 18 juil. 2026 », « 30 nov. → 5 déc. 2026 », « 14 déc. 2026 ». Vide si aucune date. */
export function periodeFr(debut?: string | null, fin?: string | null): string {
  const d = decoupe(debut), f = decoupe(fin)
  if (!d && !f) return ''
  const un = d ?? f!
  if (!d || !f || (d.a === f.a && d.m === f.m && d.j === f.j)) return `${jour(un.j)} ${MOIS[un.m - 1]} ${un.a}`
  if (d.a === f.a && d.m === f.m) return `${jour(d.j)} → ${f.j} ${MOIS[f.m - 1]} ${f.a}`
  if (d.a === f.a) return `${jour(d.j)} ${MOIS[d.m - 1]} → ${f.j} ${MOIS[f.m - 1]} ${f.a}`
  return `${jour(d.j)} ${MOIS[d.m - 1]} ${d.a} → ${f.j} ${MOIS[f.m - 1]} ${f.a}`
}

/** Rangee de chiffres cles d une carte : un chiffre non lu (null) n est pas affiche. */
export function ChiffresCarte({ chiffres }: { chiffres: { n: number | null | undefined; lbl: string; onClick?: () => void }[] }) {
  const lus = chiffres.filter(c => typeof c.n === 'number')
  if (lus.length === 0) return null
  return (
    <div className="sa-kc-chiffres" data-chiffres-carte>
      {lus.map(c => (
        c.onClick
          ? <div key={c.lbl} data-chiffre={c.lbl} role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={c.onClick} onKeyDown={e => { if (e.key === 'Enter' && c.onClick) c.onClick() }}><b>{c.n}</b><span>{c.lbl}</span></div>
          : <div key={c.lbl} data-chiffre={c.lbl}><b>{c.n}</b><span>{c.lbl}</span></div>
      ))}
    </div>
  )
}
