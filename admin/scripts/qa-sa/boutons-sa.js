/**
 * Contrôle de non-régression des boutons du Super Admin (11/12).
 *
 * Usage : NODE_PATH=<dossier de playwright> BASE=http://localhost:3720 SORTIE=/chemin/boutons.md node boutons-sa.js
 *
 * À 390×844 et 1440×900, sur l'accueil, Super Events, Animations, Pros, Joueurs, la barre du bas et le menu :
 * chaque bouton ou lien visible est essayé, et l'effet obtenu est noté (page 200, fiche, feuille ou fenêtre
 * ouverte, onglet ou contenu changé). Les écritures (Supprimer, Éditer, Valider, Dupliquer…) ne sont jamais
 * cliquées : on vérifie seulement qu'elles sont présentes et actives.
 *
 * Session Super Admin simulée : est_super_admin répond vrai, les lectures passent en clé publique, toute
 * écriture REST est refusée (403). Aucune donnée n'est modifiée.
 */
const { chromium } = require('playwright')
const fs = require('fs')

const BASE = process.env.BASE || 'http://localhost:3720'
const SORTIE = process.env.SORTIE || 'boutons.md'
const ANON = process.env.ANON || 'sb_publishable_yQcGyoh4UdlUCwA96RKSwg_3jMJVVb1'
const SEULEMENT = process.env.SCENES || ''
const ECRITURE = /supprim|déconnecter|éditer|modifier|enregistr|valider|dupliquer|déconnexion|envoyer|relancer|archiver|importer|retirer|tirer au|lancer|générer|publier|désactiver|réactiver|réinitialiser|copier|télécharger|exporter|csv|rembours|marquer|se reconnecter|ajouter|nouveau super event depuis|suspendre|bloquer|annuler la|confirmer/i

const lignes = []
const dejaVu = new Set()
const statuts = new Map()

async function contexte(navigateur, w, h, tel) {
  const ctx = await navigateur.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: tel, hasTouch: tel })
  await ctx.addInitScript(() => localStorage.setItem('flowin_admin_session', JSON.stringify({ access_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 3600 })))
  await ctx.route('**/rest/v1/**', async route => {
    const req = route.request(); const url = req.url()
    if (url.includes('/rpc/est_super_admin')) return route.fulfill({ status: 200, contentType: 'application/json', body: 'true' })
    if (req.method() !== 'GET' && req.method() !== 'HEAD' && !url.includes('/rpc/')) return route.fulfill({ status: 403, body: '{}' })
    try { const r = await route.fetch({ headers: { ...req.headers(), authorization: 'Bearer ' + ANON, apikey: ANON } }); return route.fulfill({ response: r }) } catch (e) { return route.abort() }
  })
  return ctx
}

async function statut(ctx, href) {
  if (!statuts.has(href)) {
    try { const r = await ctx.request.get(href.indexOf('http') === 0 ? href : BASE + href, { maxRedirects: 5, timeout: 20000 }); statuts.set(href, r.status()) } catch (e) { statuts.set(href, 0) }
  }
  return statuts.get(href)
}

/* Zone contrôlée : la fenêtre la plus récente, sinon la fiche, sinon la page. */
const ZONE = `(function(sel){ if (sel) return document.querySelector(sel); var d = document.querySelectorAll('[role=dialog]'); if (d.length) return d[d.length-1]; return document.querySelector('.sa-drawer') || document.querySelector('.sa-main') || document.body })`

async function lister(page, sel, retour) {
  return page.evaluate(({ sel, ZONE, retour }) => {
    const zone = eval(ZONE)(sel)
    if (!zone) return []
    document.querySelectorAll('[data-qa-i]').forEach(x => x.removeAttribute('data-qa-i'))
    const vus = {}; const out = []
    const lib = x => ((x.getAttribute('aria-label') || '') || (x.innerText || x.textContent || '').replace(/\s+/g, ' ').trim() || x.getAttribute('title') || '').slice(0, 60)
    let i = 0
    zone.querySelectorAll('button, a[href], [role=button], tbody tr').forEach(x => {
      const r = x.getBoundingClientRect(); const cs = getComputedStyle(x)
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') return
      if (x.tagName === 'TR' && cs.cursor !== 'pointer') return
      if (x.hasAttribute('data-retour-ecran') && !retour) return
      let l = lib(x); if (x.tagName === 'TR') l = 'Ligne : ' + l.slice(0, 30)
      if (!l) l = '(sans libellé ' + x.tagName.toLowerCase() + ')'
      const cle = x.tagName + '|' + l.replace(/\d+/g, '#')
      vus[cle] = (vus[cle] || 0) + 1
      if (vus[cle] > 1) return
      x.setAttribute('data-qa-i', String(i))
      out.push({ i: i++, lib: l, tag: x.tagName.toLowerCase(), href: x.getAttribute('href'), cible: x.getAttribute('target'), inactif: !!x.disabled || x.getAttribute('aria-disabled') === 'true', groupe: x.tagName === 'BUTTON' && /(^| )(primary|on|sel)( |$)/.test(x.className || '') && x.parentElement.querySelectorAll(':scope > button').length > 1, choisi: x.getAttribute('aria-current') === 'true' || x.getAttribute('aria-selected') === 'true' || /(^| )(active|actif)( |$)/.test(x.className || '') })
    })
    return out
  }, { sel: sel || '', ZONE, retour: !!retour })
}

async function photo(page, sel) {
  return page.evaluate(({ sel, ZONE }) => {
    const zone = eval(ZONE)(sel)
    const d = document.querySelector('.sa-drawer')
    const t = (zone ? zone.innerText : '').replace(/\s+/g, ' ')
    return {
      url: location.pathname + location.search, fenetres: document.querySelectorAll('[role=dialog]').length,
      fiche: d ? (d.innerText || '').slice(0, 60) : '', menu: !!document.querySelector('.sa-sb.open'),
      texte: t.length + ':' + t.slice(0, 400) + '|' + Array.prototype.map.call(document.querySelectorAll('iframe'), x => x.getAttribute('src') || '').join(',') + '|' + Array.prototype.map.call((zone || document).querySelectorAll('button'), x => (x.className || '').length + (x.getAttribute('style') || '').length).join(''), choisis: Array.prototype.map.call(document.querySelectorAll('[aria-selected=true],[aria-current=true],[aria-current=page],.active,.actif,[aria-expanded=true]'), x => (x.textContent || '').trim().slice(0, 20)).join('|'),
      haut: Math.round(window.scrollY) + ':' + Array.prototype.reduce.call(document.querySelectorAll('[data-camemberts] > div, .sa-defile, .sa-drawer-tabs, .sa-sous-onglets'), (t, x) => t + Math.round(x.scrollLeft), 0),
    }
  }, { sel: sel || '', ZONE })
}

function effet(a, b) {
  if (a.url !== b.url) return 'navigation vers ' + b.url
  if (b.fenetres > a.fenetres) return 'feuille ou fenêtre ouverte'
  if (b.fenetres < a.fenetres) return 'feuille fermée'
  if (b.fiche !== a.fiche) return b.fiche ? (a.fiche ? 'fiche changée' : 'fiche ouverte') : 'fiche fermée'
  if (b.menu !== a.menu) return b.menu ? 'menu ouvert' : 'menu fermé'
  if (b.choisis !== a.choisis) return 'onglet ou sélection changé'
  if (b.texte !== a.texte) return 'contenu changé'
  if (b.haut !== a.haut) return 'écran déplacé'
  return ''
}

async function scene(ctx, page, vue, sc) {
  if (SEULEMENT && !new RegExp(SEULEMENT).test(sc.nom)) return
  const ouvrir = async () => {
    if (sc.avant) await page.goto(BASE + sc.avant, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {})
    await page.goto(BASE + sc.url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {})
    await page.waitForTimeout(700)
    await page.addStyleTag({ content: '[role=alert]{display:none!important}' }).catch(() => {})
    if (sc.etapes) await sc.etapes(page)
    await page.waitForTimeout(500)
  }
  try { await ouvrir() } catch (e) { lignes.push({ vue, scene: sc.nom, lib: '(mise en place)', attendu: 'écran affiché', obtenu: 'impossible : ' + String(e.message).split('\n')[0].slice(0, 90), ok: sc.optionnel ? 'non testé' : 'KO' }); return }
  let cibles = await lister(page, sc.zone, sc.retour)
  if (cibles.length === 0) { lignes.push({ vue, scene: sc.nom, lib: '(aucun bouton)', attendu: '', obtenu: sc.vide || 'rien à cliquer', ok: 'non testé' }); return }
  let sale = false
  for (const c of cibles) {
    const cle = vue + '|' + (sc.groupe || sc.nom) + '|' + c.tag + '|' + c.lib.replace(/\d+/g, '#')
    if (dejaVu.has(cle)) continue
    dejaVu.add(cle)
    const L = { vue, scene: sc.nom, lib: c.lib, attendu: '', obtenu: '', ok: 'OK', cle }
    lignes.push(L)
    if (c.choisi) { L.attendu = 'onglet ou écran déjà affiché'; L.obtenu = 'présent, déjà sélectionné'; continue }
    if (c.inactif) { L.attendu = 'bouton grisé à cet endroit'; L.obtenu = 'présent, grisé (fin de carrousel ou formulaire vide)'; continue }
    if (ECRITURE.test(c.lib)) { L.attendu = 'écriture : présent et actif, non cliqué'; L.obtenu = 'présent et actif'; continue }
    if (c.tag === 'a' && c.href && c.href !== '#' && c.href.indexOf('javascript') !== 0) {
      L.attendu = 'ouvre ' + c.href.slice(0, 70) + (c.cible === '_blank' ? ' (nouvel onglet)' : '')
      if (/^(mailto|tel|sms|whatsapp):/.test(c.href)) { L.obtenu = 'lien externe, non suivi'; continue }
      if (c.href.indexOf('http') === 0 && c.href.indexOf(BASE) !== 0) { L.obtenu = 'lien externe, non suivi'; continue }
      const s = await statut(ctx, c.href)
      L.obtenu = 'page ' + s; if (!(s >= 200 && s < 400)) L.ok = 'KO'
      continue
    }
    L.attendu = c.tag === 'tr' ? 'ouvre la fiche' : 'fiche, feuille, onglet ou contenu'
    try {
      if (sale) { await ouvrir(); const l2 = await lister(page, sc.zone, sc.retour); const m = l2.find(x => x.lib === c.lib && x.tag === c.tag); if (!m) { L.obtenu = 'introuvable après retour à l’écran'; L.ok = 'KO'; continue } c.i = m.i; sale = false }
      const avant = await photo(page, sc.zone)
      const onglet = new Promise(res => { const f = p => res(p); ctx.once('page', f); setTimeout(() => { ctx.removeListener('page', f); res(null) }, 700) })
      await page.locator('[data-qa-i="' + c.i + '"]').first().click({ timeout: 4000, position: c.tag === 'tr' ? { x: 30, y: 14 } : undefined })
      const neuf = await onglet
      await page.waitForTimeout(350)
      if (neuf) { L.obtenu = 'nouvel onglet : ' + neuf.url().replace(BASE, '').slice(0, 60); await neuf.close().catch(() => {}); continue }
      const e = effet(avant, await photo(page, sc.zone))
      if (!e && c.groupe) { L.obtenu = 'déjà sélectionné dans son groupe, aucun changement attendu' } else if (!e) { L.obtenu = 'aucun effet visible'; L.ok = 'KO' } else {
        L.obtenu = e
        if (e.indexOf('navigation vers ') === 0) { const s = await statut(ctx, e.slice(16)); L.obtenu += ' (page ' + s + ')'; if (!(s >= 200 && s < 400)) L.ok = 'KO' }
        sale = true
        /* Retour rapide à l'écran : fermer la feuille ou la fiche qui vient de s'ouvrir, sans tout recharger. */
        try {
          if (e === 'feuille ou fenêtre ouverte') await page.evaluate(() => { const d = document.querySelectorAll('[role=dialog]'); const f = d[d.length - 1].querySelector('[aria-label="Fermer"]'); if (f) f.click() })
          else if (e === 'fiche ouverte') await page.evaluate(() => { const b = document.querySelector('[data-retour-fiche]'); if (b) b.click() })
          else throw new Error('pas de retour rapide')
          await page.waitForTimeout(350)
          const r = await photo(page, sc.zone)
          if (r.url === avant.url && r.fenetres === avant.fenetres && r.fiche === avant.fiche && r.texte === avant.texte) { sale = false; await lister(page, sc.zone, sc.retour) }
        } catch (e2) { /* rechargement complet au prochain bouton */ }
      }
    } catch (err) { L.obtenu = 'clic impossible : ' + String(err.message).split('\n')[0].slice(0, 80); L.ok = 'KO'; sale = true }
  }
}

/* ── Écrans ─────────────────────────────────────────────────────────────────── */
const clic = (sel, opt) => async p => { await p.locator(sel).first().click(Object.assign({ timeout: 6000 }, opt || {})); await p.waitForTimeout(700) }
const suite = (...f) => async p => { for (const x of f) await x(p) }
const NDS = '[data-vignette-se="se-nds-2026"]'

function ongletFiche(tel, k) {
  return async p => {
    if (tel) { await p.locator('[data-onglet-liste]').click({ timeout: 6000 }); await p.waitForTimeout(400); await p.locator('[data-liste-onglets] button').nth(k).click(); await p.waitForTimeout(1200) }
    else { await p.locator('.sa-drawer .sa-drawer-tab').nth(k).click({ timeout: 6000 }); await p.waitForTimeout(1200) }
  }
}
async function nbOnglets(page, tel) {
  if (!tel) return page.locator('.sa-drawer .sa-drawer-tab').count()
  const t = await page.locator('[data-onglet-liste]').getAttribute('aria-label').catch(() => null)
  const m = t && /sur (\d+)/.exec(t); return m ? Number(m[1]) : 0
}

async function scenes(page, tel) {
  const S = []
  if (tel) for (let k = 0; k < 4; k++) S.push({ nom: 'Accueil, écran ' + (k + 1), groupe: 'accueil-' + k, url: '/dashboard', etapes: async p => { for (let i = 0; i < k; i++) { await p.locator('[data-carrousel] [aria-label="Écran suivant"]').click(); await p.waitForTimeout(300) } } })
  else S.push({ nom: 'Accueil', url: '/dashboard' })
  if (tel) S.push({ nom: 'Accueil, répartition des joueurs', url: '/dashboard', etapes: clic('[data-repartition]') })

  const ouvrirNds = suite(tel ? clic('[data-onglet-kanban="passe"]') : async () => {}, clic(NDS + ' [data-ouvrir-fiche]'), async p => p.waitForTimeout(2500))
  if (tel) {
    for (const o of ['en_cours', 'a_venir', 'passe']) S.push({ nom: 'Super Events, onglet ' + o, groupe: 'se-' + o, url: '/dashboard/super-events', etapes: clic('[data-onglet-kanban="' + o + '"]') })
    S.push({ nom: 'Super Events, feuille « Plus »', url: '/dashboard/super-events', etapes: suite(clic('[data-onglet-kanban="passe"]'), clic(NDS + ' [data-plus]')) })
    S.push({ nom: 'Super Events, « Autres actions »', url: '/dashboard/super-events', etapes: clic('[data-plus-page]') })
    S.push({ nom: 'Super Events, stations dépliées', groupe: 'se-stations', url: '/dashboard/super-events', etapes: suite(clic('[data-onglet-kanban="passe"]'), clic(NDS + ' [data-plus]'), clic('[data-feuille-plus] [data-action="stations"]')), zone: NDS })
    S.push({ nom: 'Fiche super event, « Accès »', url: '/dashboard/super-events', etapes: suite(ouvrirNds, clic('[data-acces-fiche]')) })
  } else {
    S.push({ nom: 'Super Events', url: '/dashboard/super-events' })
    S.push({ nom: 'Super Events, stations dépliées', groupe: 'se-stations', url: '/dashboard/super-events', etapes: clic(NDS + ' .sa-kc-act[aria-expanded]'), zone: NDS })
  }
  await page.goto(BASE + '/dashboard/super-events', { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1200)
  let n = 0; try { await ouvrirNds(page); n = await nbOnglets(page, tel) } catch (e) { n = 0 }
  for (let k = 0; k < n; k++) S.push({ nom: 'Fiche super event, onglet ' + (k + 1), groupe: 'fiche-se', url: '/dashboard/super-events', etapes: suite(ouvrirNds, ongletFiche(tel, k)) })
  if (!n) S.push({ nom: 'Fiche super event', url: '/dashboard/super-events', etapes: ouvrirNds })
  /* 11/12 : carte du super event, et trafic d'une station (ouvert depuis la liste des stations de la fiche). */
  S.push({ nom: 'Carte du super event', url: '/dashboard/nds-carte?se=se-nds-2026', etapes: async p => p.waitForTimeout(3500) })
  S.push({ nom: 'Trafic d’une station', url: '/dashboard/super-events', etapes: suite(ouvrirNds, ongletFiche(tel, 2), clic('.sa-drawer [data-station]'), async p => p.waitForTimeout(2500)) })

  const ouvrirAnim = suite(tel ? clic('[data-carte-tel] [data-action="animations"]') : clic('.sa-kc-act[aria-expanded]'), clic('.sa-kc-detail [style*="cursor: pointer"]', { position: { x: 20, y: 12 } }), async p => p.waitForTimeout(2000))
  if (tel) {
    for (const o of ['en_cours', 'a_venir', 'passe']) S.push({ nom: 'Animations, onglet ' + o, groupe: 'anim-' + o, url: '/dashboard/events', etapes: clic('[data-onglet-kanban="' + o + '"]') })
    S.push({ nom: 'Animations, feuille « Plus »', url: '/dashboard/events', etapes: clic('[data-carte-tel]:visible [data-plus]'), optionnel: true })
    S.push({ nom: 'Fiche animation, « Accès »', url: '/dashboard/events', etapes: suite(ouvrirAnim, clic('[data-acces-fiche]')) })
  } else S.push({ nom: 'Animations', url: '/dashboard/events' })
  S.push({ nom: 'Animations, parcours mobil', url: '/dashboard/events', etapes: clic('button:has-text("Parcours mobil")') })
  S.push({ nom: 'Animations, animations dépliées', groupe: 'anim-detail', url: '/dashboard/events', etapes: tel ? clic('[data-carte-tel] [data-action="animations"]') : clic('.sa-kc-act[aria-expanded]') })
  await page.goto(BASE + '/dashboard/events', { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1200)
  n = 0; try { await ouvrirAnim(page); n = await nbOnglets(page, tel) } catch (e) { n = 0 }
  for (let k = 0; k < n; k++) S.push({ nom: 'Fiche animation, onglet ' + (k + 1), groupe: 'fiche-anim', url: '/dashboard/events', etapes: suite(ouvrirAnim, ongletFiche(tel, k)) })

  for (const [nom, url] of [['Pros', '/dashboard/pros'], ['Joueurs', '/dashboard/joueurs']]) {
    S.push({ nom, url })
    const ouvrirFiche = suite(clic('.sa-main tbody tr', { position: { x: 30, y: 14 } }), async p => p.waitForTimeout(1500))
    await page.goto(BASE + url, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1200)
    n = 0; try { await ouvrirFiche(page); n = await nbOnglets(page, tel) } catch (e) { n = 0 }
    if (!n) lignes.push({ vue: tel ? '390' : '1440', scene: 'Fiche ' + nom.toLowerCase(), lib: '(fiche)', attendu: 'ouvrir la première ligne', obtenu: 'liste vide sans la vraie session Super Admin', ok: 'non testé' })
    for (let k = 0; k < n; k++) S.push({ nom: 'Fiche ' + nom.toLowerCase() + ', onglet ' + (k + 1), groupe: 'fiche-' + nom, url, etapes: suite(ouvrirFiche, ongletFiche(tel, k)) })
  }
  S.push({ nom: 'Bons et factures', url: '/dashboard/nds-bon-commande' })
  S.push({ nom: '« ← Retour » de page', url: '/dashboard/pros', avant: '/dashboard', zone: '.sa-main > div:first-child', retour: true })
  if (tel) {
    S.push({ nom: 'Barre du bas', url: '/dashboard/pros', zone: '[data-barre-sa]' })
    S.push({ nom: 'Menu', url: '/dashboard', etapes: clic('[data-barre-sa] [data-nav="menu"]'), zone: '.sa-sb' })
  } else S.push({ nom: 'Menu', url: '/dashboard', zone: '.sa-sb' })
  return S
}

;(async () => {
  for (const [w, h, tel] of [[390, 844, true], [1440, 900, false]]) {
    if (process.env.VUE && process.env.VUE !== String(w)) continue
    let navigateur, ctx, page
    const demarrer = async () => {
      if (navigateur) await navigateur.close().catch(() => {})
      navigateur = await chromium.launch()
      ctx = await contexte(navigateur, w, h, tel)
      page = await ctx.newPage()
      page.on('pageerror', e => lignes.push({ vue: String(w), scene: 'erreur de page', lib: page.url().replace(BASE, ''), attendu: 'aucune erreur', obtenu: String(e.message).slice(0, 120), ok: 'KO' }))
    }
    await demarrer()
    const S = await scenes(page, tel)
    for (const sc of S) {
      /* Un navigateur tombé (mémoire) est relancé, et l'écran rejoué une fois. */
      for (let essai = 0; essai < 2; essai++) {
        const debut = lignes.length
        if (page.isClosed() || !navigateur.isConnected()) await demarrer()
        await scene(ctx, page, String(w), sc).catch(() => {})
        const tombe = page.isClosed() || !navigateur.isConnected()
        if (!tombe) break
        if (essai === 0) { lignes.splice(debut).forEach(l => dejaVu.delete(l.cle)) }
      }
      process.stdout.write('.')
    }
    await navigateur.close().catch(() => {})
  }
  const ko = lignes.filter(l => l.ok === 'KO'), nt = lignes.filter(l => l.ok === 'non testé')
  const c = s => String(s || '').replace(/\|/g, '/').replace(/\n/g, ' ')
  let md = '# Boutons du Super Admin : contrôle de non-régression\n\n'
  md += lignes.length + ' lignes · ' + (lignes.length - ko.length - nt.length) + ' OK · ' + ko.length + ' KO · ' + nt.length + ' non testées\n\n'
  if (ko.length) { md += '## KO\n\n| Vue | Écran | Bouton | Attendu | Obtenu |\n|---|---|---|---|---|\n'; ko.forEach(l => { md += '| ' + [l.vue, l.scene, l.lib, l.attendu, l.obtenu].map(c).join(' | ') + ' |\n' }); md += '\n' }
  md += '## Détail\n\n| Vue | Écran | Bouton | Effet attendu | Effet obtenu | Résultat |\n|---|---|---|---|---|---|\n'
  lignes.forEach(l => { md += '| ' + [l.vue, l.scene, l.lib, l.attendu, l.obtenu, l.ok].map(c).join(' | ') + ' |\n' })
  fs.writeFileSync(SORTIE, md)
  console.log('\n' + lignes.length + ' lignes, ' + ko.length + ' KO, ' + nt.length + ' non testées -> ' + SORTIE)
  ko.forEach(l => console.log('KO', l.vue, '|', l.scene, '|', l.lib, '|', l.obtenu))
})()
