#!/usr/bin/env node
/* Contrôle de Super Admin › Commercial › Diffusion : envoi « ton compte Flowin est prêt » par paquets (11/12/2026).
   AUCUN envoi réel : la session Super Admin, la liste des participants et la fonction Edge sont SIMULÉES par
   interception réseau ; toute autre écriture vers Supabase est bloquée et comptée (attendu : 0).
   Usage : (cd admin && npx next build && npx next start -p 3210) puis
           BASE=http://localhost:3210 SORTIE=/chemin/captures node scripts/controle/envoi-compte-pret.mjs */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chargerPlaywright, lancer } from './_playwright.mjs'

const BASE = process.env.BASE || 'http://localhost:3210'
const SORTIE = process.env.SORTIE || '/tmp/envoi-compte'
mkdirSync(SORTIE, { recursive: true })
const pw = chargerPlaywright()
if (!pw) { console.error('Playwright introuvable'); process.exit(2) }

const NB = 340 // participants fictifs retenus
const uuid = (i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0')
const contacts = []
for (let i = 1; i <= NB; i++) contacts.push({ joueur_id: uuid(i), prenom: 'Prénom' + i, nom: 'Nom' + i, email: 'personne' + i + '@courriel.invalid', tel: '', optin: true, origines: [], operations: [], lots: [] })
contacts.push({ joueur_id: uuid(900), prenom: 'Sans', nom: 'Accord', email: 'sans.accord@courriel.invalid', tel: '', optin: false, origines: [], operations: [], lots: [] })

let echecs = 0
const verifier = (ok, texte) => { console.log((ok ? 'OK   ' : 'ÉCHEC ') + texte); if (!ok) echecs++ }

/* Fonction Edge simulée. mode : 'absente' | 'verrou' | 'actif' ; plafondApres : nombre d'envois avant le plafond. */
function simulateur(mode, plafondApres) {
  const sim = { envoyes: 0, appels: [], ecritures: 0, fuites: 0 }
  sim.route = async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    if (mode === 'absente') return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"code":"NOT_FOUND"}' })
    const brut = req.postData() || '{}'
    const p = JSON.parse(brut)
    if (brut.indexOf('@') >= 0) sim.fuites++ // la page ne doit jamais envoyer d'adresse
    sim.appels.push({ action: p.action, max: p.max, ids: (p.joueurs || []).length })
    let envoyes = 0, plafond = false
    const actif = mode === 'actif'
    if (actif && p.action === 'envoyer') {
      const voulu = Math.min(20, p.max || 20, NB - sim.envoyes)
      const permis = plafondApres == null ? voulu : Math.max(0, Math.min(voulu, plafondApres - sim.envoyes))
      envoyes = permis; plafond = permis < voulu
      sim.envoyes += envoyes
      await new Promise((r) => setTimeout(r, 120))
    }
    const etat = { campagne: p.campagne, nom_evenement: 'Événement de démonstration', liaison: 'à', a_envoyer: NB - sim.envoyes, envoyes: sim.envoyes, erreurs: 0, incertains: 0, exclus: {} }
    const corps = { ok: true, actif, canal: 'gmail', lot: 20, plafond_jour: 450, pdf: true, etat, reste: etat.a_envoyer, envoyes: p.action === 'test' && actif ? 1 : envoyes, erreurs: 0, plafond }
    if (!actif && p.action !== 'etat') { corps.skipped = true; corps.raison = 'envoi désactivé' }
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(corps) })
  }
  return sim
}

async function ouvrir(nav, sim) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true })
  await ctx.addInitScript(() => { window.localStorage.setItem('flowin_admin_session', JSON.stringify({ access_token: 'jeton-simule', expires_at: Math.floor(Date.now() / 1000) + 3600 })) })
  const json = (corps) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(corps) })
  /* Tout Supabase est coupé : lectures vides, écritures bloquées et comptées. Puis les 3 réponses simulées. */
  await ctx.route(/supabase\.co\//, (route) => {
    const m = route.request().method()
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
    if (m !== 'GET' && m !== 'HEAD') sim.ecritures++
    return route.fulfill(json([]))
  })
  await ctx.route('**/rest/v1/rpc/est_super_admin', (route) => route.fulfill(json(true)))
  await ctx.route('**/rest/v1/rpc/crm_pro', (route) => route.fulfill(json(contacts)))
  await ctx.route('**/rest/v1/rpc/crm_parrains_pro', (route) => route.fulfill(json([])))
  await ctx.route('**/functions/v1/envoi-compte-pret', sim.route)
  const page = await ctx.newPage()
  await page.goto(BASE + '/dashboard/diffusion-compte', { waitUntil: 'domcontentloaded' })
  /* La coque du tableau de bord affiche un bandeau fixe « Reconnectez-vous » parce que la session simulée ne lit
     ni pros ni joueurs (lectures vides) : artefact du test, masqué pour ne pas couvrir les boutons. */
  await page.addStyleTag({ content: 'div[role="alert"][style*="position: fixed"]{display:none !important}' })
  await page.waitForSelector('[data-envoi]', { timeout: 30000 })
  await page.waitForFunction(() => document.querySelector('[data-envoi]').getAttribute('data-envoi-etat') !== 'attente', null, { timeout: 15000 })
  return { ctx, page }
}
const sansDefilement = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const capture = async (page, nom) => { await page.locator('[data-envoi]').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(SORTIE, nom + '.png') }) }
const texte = (page, sel) => page.locator(sel).first().innerText()

const nav = await lancer(pw)
try {
  /* 1. Fonction non déployée (état réel d'aujourd'hui) : verrouillé. */
  { const sim = simulateur('absente'); const { ctx, page } = await ouvrir(nav, sim)
    verifier(await page.locator('[data-envoi-verrouille]').isDisabled(), '1. fonction absente : bouton désactivé')
    verifier((await texte(page, '[data-envoi-raison]')).indexOf('non installée') >= 0, '1. message « Fonction d\'envoi non installée »')
    verifier(await page.locator('[data-envoyer]').count() === 0, '1. aucun bouton d\'envoi actif')
    verifier(await sansDefilement(page), '1. pas de défilement horizontal à 390 px')
    await capture(page, '1-fonction-absente'); await ctx.close() }

  /* 2. Fonction présente, secret absent : verrouillé, mode à blanc. */
  { const sim = simulateur('verrou'); const { ctx, page } = await ouvrir(nav, sim)
    verifier(await page.locator('[data-envoi-verrouille]').isDisabled(), '2. secret absent : bouton désactivé')
    verifier((await texte(page, '[data-envoi-raison]')).indexOf(NB + ' partiraient') >= 0, '2. mode à blanc : « ' + NB + ' partiraient »')
    verifier(sim.appels.every((a) => a.action === 'etat'), '2. seulement des appels « etat » (' + sim.appels.length + ')')
    verifier(sim.fuites === 0 && sim.appels[0].ids === NB, '2. la requête porte ' + NB + ' identifiants, aucune adresse')
    /* L'aperçu et le PDF marchent toujours. */
    await page.click('[data-onglet="email"]')
    const src = await page.locator('iframe[title="Aperçu de l\'e-mail"]').getAttribute('srcdoc')
    verifier(!!src && src.indexOf('Ouvrir mon compte') > 0 && src.indexOf('participation à Événement de démonstration') > 0, '2. aperçu e-mail présent, nom de l\'événement lu dans la réponse')
    await capture(page, '2b-apercu-email')
    await page.click('[data-onglet="pdf"]')
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('[data-pdf]')])
    verifier(dl.suggestedFilename() === 'Mon-compte-Flowin.pdf', '2. PDF d\'aperçu téléchargé (' + dl.suggestedFilename() + ')')
    verifier(await sansDefilement(page), '2. pas de défilement horizontal à 390 px')
    await capture(page, '2-verrouille-secret-absent'); await ctx.close() }

  /* 3. Actif simulé : paquet de 300 enchaîné. */
  { const sim = simulateur('actif'); const { ctx, page } = await ouvrir(nav, sim)
    verifier(await page.locator('[data-envoyer]').isEnabled(), '3. actif : bouton « Envoyer le paquet » disponible')
    await capture(page, '3a-actif')
    await page.click('[data-taille="300"]')
    await page.click('[data-envoyer]')
    verifier((await texte(page, '[data-confirmation]')).indexOf('Envoyer 300 e-mails maintenant') >= 0, '3. confirmation qui rappelle le nombre (300)')
    verifier(sim.appels.filter((a) => a.action === 'envoyer').length === 0, '3. rien n\'est parti avant la confirmation')
    await capture(page, '3b-confirmation')
    await page.click('[data-annuler]')
    verifier(await page.locator('[data-envoyer]').isVisible() && sim.envoyes === 0, '3. « Annuler » : retour, 0 envoi')
    await page.click('[data-envoyer]'); await page.click('[data-confirmer]')
    await page.waitForSelector('[data-progression]')
    await page.waitForFunction(() => parseInt(document.querySelector('[data-avancement]')?.textContent || '0', 10) >= 100, null, { timeout: 20000 })
    await capture(page, '3c-progression')
    verifier(await sansDefilement(page), '3. pas de défilement horizontal pendant l\'envoi')
    await page.waitForSelector('[data-bilan]:has-text("Paquet terminé")', { timeout: 30000 })
    const env = sim.appels.filter((a) => a.action === 'envoyer')
    verifier(sim.envoyes === 300, '3. 300 envois simulés (' + sim.envoyes + ')')
    verifier(env.length === 15 && env.every((a) => a.max <= 20), '3. 15 appels enchaînés de 20 au plus (' + env.length + ')')
    verifier((await texte(page, '[data-bilan]')).indexOf('300 envoyés') >= 0, '3. bilan « Paquet terminé : 300 envoyés »')
    verifier((await texte(page, '[data-compteur="envoyes"]')).indexOf('300') >= 0 && (await texte(page, '[data-compteur="restants"]')).indexOf(String(NB - 300)) >= 0, '3. compteurs : 300 envoyés, ' + (NB - 300) + ' restants')
    verifier((await texte(page, '[data-envoyer]')).indexOf('(' + (NB - 300) + ')') >= 0, '3. paquet suivant limité au reste (' + (NB - 300) + ')')
    verifier(sim.fuites === 0 && sim.ecritures === 0, '3. aucune adresse dans les requêtes, 0 autre écriture vers Supabase')
    await capture(page, '3d-paquet-termine')
    await page.click('[data-test]'); await page.waitForSelector('[data-bilan]:has-text("Test envoyé")')
    verifier(sim.appels.filter((a) => a.action === 'test').length === 1, '3. « M\'envoyer un test » : un seul appel « test »')
    await ctx.close() }

  /* 4. Arrêt en cours de paquet. */
  { const sim = simulateur('actif'); const { ctx, page } = await ouvrir(nav, sim)
    await page.click('[data-taille="300"]'); await page.click('[data-envoyer]'); await page.click('[data-confirmer]')
    await page.waitForFunction(() => parseInt(document.querySelector('[data-avancement]')?.textContent || '0', 10) >= 40, null, { timeout: 20000 })
    await page.click('[data-arret]')
    await page.waitForSelector('[data-bilan]:has-text("Arrêté")', { timeout: 15000 })
    const fige = sim.envoyes
    await page.waitForTimeout(1200)
    verifier(fige > 0 && fige < 300 && sim.envoyes === fige, '4. arrêt : ' + fige + ' envoyés, plus aucun appel ensuite')
    verifier((await texte(page, '[data-bilan]')).indexOf(fige + ' envoyés') >= 0, '4. bilan « Arrêté : ' + fige + ' envoyés »')
    verifier(await page.locator('[data-envoyer]').isEnabled(), '4. reprise possible (bouton de nouveau disponible)')
    await capture(page, '4-arret'); await ctx.close() }

  /* 5. Plafond du jour atteint au bout de 50 envois. */
  { const sim = simulateur('actif', 50); const { ctx, page } = await ouvrir(nav, sim)
    await page.click('[data-taille="100"]'); await page.click('[data-envoyer]')
    verifier((await texte(page, '[data-confirmation]')).indexOf('Envoyer 100 e-mails') >= 0, '5. confirmation à 100')
    await page.click('[data-confirmer]')
    await page.waitForSelector('[data-bilan]:has-text("Plafond du jour atteint")', { timeout: 20000 })
    const n = sim.appels.filter((a) => a.action === 'envoyer').length
    await page.waitForTimeout(800)
    verifier(sim.envoyes === 50 && sim.appels.filter((a) => a.action === 'envoyer').length === n, '5. plafond : arrêt net à 50, aucun appel ensuite')
    verifier((await texte(page, '[data-bilan]')).indexOf('50 envoyés') >= 0, '5. bilan « Plafond du jour atteint : 50 envoyés »')
    verifier(await sansDefilement(page), '5. pas de défilement horizontal')
    await capture(page, '5-plafond'); await ctx.close() }
} finally { await nav.close() }
console.log(echecs ? echecs + ' échec(s)' : 'Tout est conforme.')
process.exit(echecs ? 1 : 0)
