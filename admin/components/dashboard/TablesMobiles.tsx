'use client'

/**
 * Tableaux lisibles sur telephone (audit ergonomie 17/11/2026, expert 5).
 *
 * Sous 760 px, chaque tableau de 4 colonnes et plus (ou plus large que l'ecran) du Super Admin et de
 * l'espace pro devient une pile de CARTES : une carte par ligne, chaque cellule precedee du titre de
 * sa colonne. L'en-tete reste visible (bandeau defilant) pour garder le TRI. Au-dela de 10 lignes, les
 * suivantes sont repliees derriere « Afficher 10 de plus » : plus de liste interminable a faire defiler.
 * Rien n'est retire : memes lignes, memes clics (ouverture de fiche), meme recherche, meme tri ; sur
 * ordinateur, aucun changement. Un tableau peut s'exclure avec l'attribut data-garder-table.
 * 11/12 : le nom passe en titre de la carte (colonne reperee par son intitule, ou data-tm-titre="n"
 * sur le tableau), les cases vides ne sont plus affichees, intitules en 13 px.
 *
 * Le composant ne touche qu'a des attributs (data-label, data-tm-*) et a un <tfoot> qu'il ajoute
 * lui-meme : React garde la main sur thead/tbody.
 */
import { useEffect } from 'react'

const PAS = 10
const MQ = '(max-width: 760px)'

const CSS = `
@media ${MQ} {
  table.tm-cartes, table.tm-cartes > tbody { display: block; width: 100% !important; min-width: 0 !important; }
  table.tm-cartes > thead { display: block; overflow-x: auto; -webkit-overflow-scrolling: touch; margin-bottom: 8px; }
  table.tm-cartes > thead > tr { display: flex; gap: 6px; }
  table.tm-cartes > thead > tr > th { display: flex; align-items: center; flex-shrink: 0; white-space: nowrap; border: 1px solid var(--sa-border, #DCE4F2) !important; border-radius: 999px; padding: 8px 14px !important; min-height: 44px; font-size: 13px !important; box-sizing: border-box; background: #fff; }
  table.tm-cartes > thead > tr > th:empty { display: none; }
  /* Une carte par ligne : le nom en titre, puis chaque information precedee de son intitule. Les cases
     vides ne sont pas affichees ; un toucher sur la carte ouvre la fiche (meme clic que la ligne). */
  table.tm-cartes > tbody > tr { display: flex; flex-direction: column; background: #fff; border: 1px solid var(--sa-border, #DCE4F2); border-radius: 14px; margin: 0 0 10px; padding: 10px 14px; box-sizing: border-box; }
  table.tm-cartes > tbody > tr > td { display: grid; grid-template-columns: 36% minmax(0, 1fr); align-items: baseline; gap: 10px; width: auto !important; border: none !important; padding: 4px 0 !important; text-align: right; font-size: 14px; white-space: normal !important; min-width: 0 !important; max-width: none !important; word-break: break-word; }
  table.tm-cartes > tbody > tr > td[colspan], table.tm-cartes > tbody > tr > td[data-label=""] { display: block; text-align: center; }
  table.tm-cartes > tbody > tr > td > * { max-width: 100%; justify-self: end; white-space: normal !important; overflow-wrap: anywhere; }
  table.tm-cartes > tbody > tr > td::before { content: attr(data-label); text-align: left; font-size: 13px; overflow-wrap: normal; word-break: normal; hyphens: none; font-weight: 600; color: var(--sa-muted, #64748B); }
  table.tm-cartes > tbody > tr > td[data-label=""]::before { display: none; }
  table.tm-cartes > tbody > tr > td[data-tm-titre] { order: -1; display: block; text-align: left; font-size: 16px; font-weight: 800; line-height: 1.25; padding: 2px 0 6px !important; }
  table.tm-cartes > tbody > tr > td[data-tm-titre]::before { display: none; }
  table.tm-cartes > tbody > tr > td[data-tm-titre] > * { justify-self: start; }
  table.tm-cartes > tbody > tr > td[data-tm-vide] { display: none; }
  table.tm-cartes > tbody > tr[data-tm-cache] { display: none !important; }
  table.tm-cartes > tfoot { display: block; }
  table.tm-cartes > tfoot td { display: block; padding: 0 !important; border: none !important; }
  .tm-plus { width: 100%; min-height: 48px; border-radius: 999px; border: 1.5px solid var(--fl-bleu, #3B5CC4); background: #fff; color: var(--fl-bleu, #3B5CC4); font-weight: 800; font-size: 14px; cursor: pointer; font-family: inherit; }
}
table > tfoot.tm-pied { display: none; }
@media ${MQ} { table.tm-cartes > tfoot.tm-pied { display: block; } }
`

function libelles(t: HTMLTableElement): string[] {
  const lignes = t.tHead ? t.tHead.rows : null
  if (!lignes || !lignes.length) return []
  const r = lignes[lignes.length - 1]
  const out: string[] = []
  for (let i = 0; i < r.cells.length; i++) {
    const c = r.cells[i]
    const txt = (c.innerText || c.textContent || '').replace(/[▲▼↑↓⇅]/g, '').trim()
    const span = c.colSpan || 1
    for (let k = 0; k < span; k++) out.push(txt)
  }
  return out
}

const limites = new WeakMap<HTMLTableElement, number>()

/* Colonne qui sert de titre a la carte : celle indiquee par data-tm-titre sur le tableau, sinon la
   premiere dont l intitule designe une personne ou un commerce, sinon la premiere colonne. */
const TITRE = /^(nom|pro|pros|partenaire|joueur|gagnant|contact|enseigne|client|commerce|raison sociale|animation|station|prospect|destinataire)\b/i
function colonneTitre(t: HTMLTableElement, noms: string[]): number {
  const force = t.getAttribute('data-tm-titre')
  if (force != null && force !== '' && !isNaN(Number(force))) return Number(force)
  for (let i = 0; i < noms.length; i++) if (TITRE.test(noms[i])) return i
  return 0
}
const VIDES = ['', '—', '-', '–']
function estVide(c: HTMLTableCellElement): boolean {
  if (c.querySelector('img,svg,button,input,select,a,video')) return false
  return VIDES.indexOf((c.textContent || '').trim()) >= 0
}

function traiterTable(t: HTMLTableElement, mobile: boolean) {
  if (t.hasAttribute('data-garder-table')) return
  const body = t.tBodies[0]
  if (!body) return
  if (!mobile) {
    if (t.classList.contains('tm-cartes')) t.classList.remove('tm-cartes')
    for (let i = 0; i < body.rows.length; i++) if (body.rows[i].hasAttribute('data-tm-cache')) body.rows[i].removeAttribute('data-tm-cache')
    return
  }
  const noms = libelles(t)
  if (!t.classList.contains('tm-cartes')) {
    const large = t.scrollWidth > window.innerWidth - 8
    if (noms.length < 4 && !large) return
    t.classList.add('tm-cartes')
  }
  const rows = body.rows
  const iTitre = colonneTitre(t, noms)
  for (let i = 0; i < rows.length; i++) {
    const cells = rows[i].cells
    /* Titre de cette ligne : la colonne titre, ou, si elle est vide (prospect sans enseigne), la
       premiere autre colonne « nom / contact » remplie. */
    let iLigne = iTitre
    if (cells.length > iTitre && cells.length === noms.length && estVide(cells[iTitre])) {
      for (let k = 0; k < cells.length; k++) if (k !== iTitre && TITRE.test(noms[k] || '') && !estVide(cells[k])) { iLigne = k; break }
    }
    let col = 0
    for (let j = 0; j < cells.length; j++) {
      const seule = cells[j].colSpan > 1 && cells.length === 1
      const lab = seule ? '' : (noms[col] || '')
      if (cells[j].getAttribute('data-label') !== lab) cells[j].setAttribute('data-label', lab)
      const titre = !seule && col === iLigne
      if (titre !== cells[j].hasAttribute('data-tm-titre')) { if (titre) cells[j].setAttribute('data-tm-titre', ''); else cells[j].removeAttribute('data-tm-titre') }
      const vide = !seule && !titre && estVide(cells[j])
      if (vide !== cells[j].hasAttribute('data-tm-vide')) { if (vide) cells[j].setAttribute('data-tm-vide', ''); else cells[j].removeAttribute('data-tm-vide') }
      col += cells[j].colSpan || 1
    }
  }
  const lim = limites.get(t) || PAS
  for (let i = 0; i < rows.length; i++) {
    const cacher = i >= lim
    if (cacher !== rows[i].hasAttribute('data-tm-cache')) {
      if (cacher) rows[i].setAttribute('data-tm-cache', '1')
      else rows[i].removeAttribute('data-tm-cache')
    }
  }
  let pied = t.querySelector(':scope > tfoot.tm-pied') as HTMLTableSectionElement | null
  const reste = rows.length - lim
  if (reste > 0) {
    if (!pied) {
      pied = document.createElement('tfoot')
      pied.className = 'tm-pied'
      pied.innerHTML = '<tr><td><button type="button" class="tm-plus"></button></td></tr>'
      const b = pied.querySelector('button') as HTMLButtonElement
      b.addEventListener('click', () => { limites.set(t, (limites.get(t) || PAS) + PAS); traiterTable(t, true) })
      t.appendChild(pied)
    }
    const b = pied.querySelector('button') as HTMLButtonElement
    const txt = 'Afficher ' + Math.min(PAS, reste) + ' de plus (' + reste + ' restant' + (reste > 1 ? 's' : '') + ')'
    if (b.textContent !== txt) b.textContent = txt
  } else if (pied) {
    pied.remove()
  }
}

export default function TablesMobiles() {
  useEffect(() => {
    const mq = window.matchMedia(MQ)
    let planifie = 0
    const tout = () => {
      planifie = 0
      const tables = document.querySelectorAll('table')
      for (let i = 0; i < tables.length; i++) traiterTable(tables[i] as HTMLTableElement, mq.matches)
    }
    const plus_tard = () => { if (!planifie) planifie = window.requestAnimationFrame(tout) }
    const obs = new MutationObserver(plus_tard)
    obs.observe(document.body, { childList: true, subtree: true })
    const surMq = () => plus_tard()
    if (mq.addEventListener) mq.addEventListener('change', surMq)
    tout()
    return () => {
      obs.disconnect()
      if (planifie) window.cancelAnimationFrame(planifie)
      if (mq.removeEventListener) mq.removeEventListener('change', surMq)
    }
  }, [])
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />
}
