/**
 * Playwright (390 et 1440 px, base locale) : parcours « rejoindre un super event » (maquette 10/12, ecrans 4 et 5) :
 * Station → Lot (editeur : description, conditions, nombre de lots identiques, plusieurs lots) → Mes billets (vrai billet) → Envoi.
 * Aucun prix dans le parcours (plus de grille de tarifs, ni « € HT », ni « Tarif »).
 * 1. visiteur sans compte (brouillon restaure) ; 2. avec compte : envoi, lots en base ; 3. pro valide : carte puis editeur de lot.
 * usage : node pro-rejoindre.js <dossier-sortie> [url-app] [url-shim]
 */
const { chromium } = require('playwright')
const { Pool } = require('pg')
const OUT = process.argv[2], BASE = process.argv[3] || 'http://127.0.0.1:3100', SHIM = process.argv[4] || 'http://127.0.0.1:54321'
const pool = new Pool({ host: '/tmp', port: 54399, user: 'postgres', database: 'flowin_chain' })
let ko = 0; const v = (n, ok, d) => { console.log((ok ? 'OK ' : 'KO ') + n + (d ? ' [' + String(d).slice(0, 110) + ']' : '')); if (!ok) ko++ }
const SESSION = (uid, email) => { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'); const exp = Math.floor(Date.now() / 1000) + 86400
  return { access_token: b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: uid, email, role: 'authenticated', exp, aud: 'authenticated' }) + '.sig', refresh_token: 'r', expires_in: 86400, expires_at: exp, token_type: 'bearer', user: { id: uid, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } } }
const UID = '00000000-0000-4000-8000-0000000000a1', MAIL = 'boulangerie@test.invalid'
const SE = 'se-nice-jazz-festival-demo'
const FENETRES = [[390, 844, 'm390'], [1440, 900, 'd1440']]
const PRIX = /€\s*HT|Tarif|IBAN|Pack souhaité/
const BROUILLON = JSON.stringify({ seId: SE, persona: 'commerce', nomCommerce: 'Cave de test', categorie: 'Autre', categorieAutre: 'Cave à bières artisanales', adresse: '1 rue de test', cp: '06000', ville: 'Nice', dateD: '', dateF: '',
  lots: [{ id: 'l1', nom: 'Un panier de test', quantite: 3, valeur: 0, type: 'tirage', conditions: 'Sur présentation du billet' }, { id: 'l2', nom: 'Une dégustation de test', quantite: 1, valeur: 0, type: 'tirage', conditions: '' }], offre: '', diffPhysique: true, diffDigital: true })

async function debord(p, tag, nom) { if (tag === 'm390') v(nom + ' : pas de debordement a 390 px', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2))) }
/** L'element tient dans la fenetre sans defiler la page (carrousel sans scroll). */
async function visible(p, sel) { const b = await p.locator(sel).first().boundingBox(); const h = p.viewportSize().height; return !!b && b.y >= 0 && b.y + b.height <= h }

;(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  for (const [w, h, tag] of FENETRES) {
    // ---------- 1. VISITEUR SANS COMPTE : brouillon restaure sur Mes billets ----------
    await fetch(SHIM + '/__as?sub=', { method: 'POST' })
    let ctx = await br.newContext({ viewport: { width: w, height: h } })
    await ctx.addInitScript(b => { try { if (!sessionStorage.getItem('qa-i')) { sessionStorage.setItem('qa-i', '1'); localStorage.setItem('flowin.rejoindre.brouillon.v1', b) } } catch (e) {} }, BROUILLON)
    let p = await ctx.newPage()
    await p.goto(BASE + `/rejoindre?se=${SE}&reprise=1`, { waitUntil: 'networkidle', timeout: 90000 })
    await p.waitForSelector('[data-mes-billets]', { timeout: 20000 }).catch(() => {})
    v(tag + ' visiteur : reprise sur l’écran Mes billets', (await p.locator('[data-rejoindre-ecran]').getAttribute('data-rejoindre-ecran')) === '3')
    v(tag + ' visiteur : un billet par lot (2)', await p.locator('[data-billet]').count() === 2)
    v(tag + ' visiteur : « 3 billets en jeu »', /3\s*billets en jeu/.test(await p.locator('[data-billet="1"] [data-stock]').innerText()))
    v(tag + ' visiteur : vrai billet (billets-partenaires) affiché', /billets-partenaires\.html\?apercu=/.test(await p.locator('[data-billet="1"] iframe').getAttribute('src') || ''))
    v(tag + ' visiteur : compte requis pour envoyer', await p.locator('[data-compte-requis]').count() === 1)
    if (tag === 'm390') {
      v(tag + ' visiteur : « Créer mon compte » dans l’écran', await visible(p, 'text=Créer mon compte'))
      v(tag + ' visiteur : « J’ai déjà un compte » dans l’écran', await visible(p, 'text=J’ai déjà un compte'))
      v(tag + ' visiteur : « ← Retour » dans l’écran', await visible(p, 'text=← Retour'))
    }
    v(tag + ' visiteur : aucun prix ni tarif', !PRIX.test(await p.locator('body').innerText()))
    const fr = p.frames().find(f => /billets-partenaires/.test(f.url()))
    if (fr) {
      await fr.waitForSelector('.lot', { timeout: 15000 }).catch(() => {})
      const lot = await fr.locator('.lot').first().innerText().catch(() => '')
      v(tag + ' billet : la description, jamais « valeur 0 € »', lot.includes('Un panier de test') && !/valeur\s*0/.test(lot), lot)
    } else v(tag + ' billet : cadre trouvé', false)
    await debord(p, tag, 'visiteur billets')
    await p.screenshot({ path: `${OUT}/60-visiteur-billets-${tag}.png` })
    // Retour : editeur de lot
    await p.getByRole('button', { name: '← Retour' }).click()
    await p.waitForSelector('[data-editeur-lot]')
    v(tag + ' éditeur : 2 lots en onglets', await p.locator('.rj-onglet').count() === 2)
    v(tag + ' éditeur : champs description, conditions, quantité', await p.locator('[data-lot-description]').count() === 1 && await p.locator('[data-lot-conditions]').count() === 1 && await p.locator('[data-lot-quantite]').count() === 1)
    await p.getByRole('button', { name: 'Un lot de plus' }).click()
    v(tag + ' éditeur : quantité + → 4', (await p.locator('[data-lot-quantite] strong').innerText()) === '4')
    await p.locator('[data-ajouter-lot]').click()
    v(tag + ' éditeur : « + Ajouter un autre lot » → 3 onglets', await p.locator('.rj-onglet').count() === 3)
    v(tag + ' éditeur : aucun prix ni tarif', !PRIX.test(await p.locator('body').innerText()))
    await debord(p, tag, 'visiteur éditeur')
    await p.screenshot({ path: `${OUT}/61-editeur-lot-${tag}.png` })
    await ctx.close()

    // ---------- 2. AVEC COMPTE : retour, restauration, envoi ----------
    await fetch(SHIM + '/__as?sub=' + UID, { method: 'POST' })
    await pool.query("delete from public.demandes_rattachement_super_event where pro_id = 'pro-demo'")
    ctx = await br.newContext({ viewport: { width: w, height: h } })
    await ctx.addInitScript(([s, b]) => { try { localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); if (!sessionStorage.getItem('qa-i')) { sessionStorage.setItem('qa-i', '1'); localStorage.setItem('flowin.rejoindre.brouillon.v1', b) } } catch (e) {} },
      [SESSION(UID, MAIL), BROUILLON])
    p = await ctx.newPage()
    await p.goto(BASE + `/rejoindre?se=${SE}&reprise=1`, { waitUntil: 'networkidle', timeout: 90000 })
    await p.waitForSelector('[data-publier]', { timeout: 20000 }).catch(() => {})
    v(tag + ' avec compte : saisie restaurée sur Mes billets, bouton Envoyer', await p.locator('[data-publier]').count() === 1 && await p.locator('[data-compte-requis]').count() === 0)
    await p.screenshot({ path: `${OUT}/64-avec-compte-billets-${tag}.png` })
    await p.locator('[data-publier]').click()
    await p.waitForSelector('[data-rejoindre-resultat]', { timeout: 20000 }).catch(() => {})
    v(tag + ' résultat : « Demande envoyée », aucun prix ni virement', (await p.locator('body').innerText()).includes('Demande envoyée') && !PRIX.test(await p.locator('body').innerText()))
    const r = await pool.query("select pro_id, super_event_id, categorie, offre, statut, lots from public.demandes_rattachement_super_event where pro_id = 'pro-demo' order by id desc limit 1")
    const row = r.rows[0] || {}
    v(tag + ' demande enregistrée : statut en_attente, pro_id du compte', row.statut === 'en_attente' && row.pro_id === 'pro-demo' && row.super_event_id === SE, JSON.stringify(row).slice(0, 90))
    v(tag + ' demande : catégorie « Autre : précision »', row.categorie === 'Autre : Cave à bières artisanales', row.categorie)
    const lots = Array.isArray(row.lots) ? row.lots : []
    v(tag + ' demande : 2 lots (description, conditions, quantité), sans valeur', lots.length === 2 && lots[0].titre === 'Un panier de test' && lots[0].quantite === 3 && lots[0].conditions === 'Sur présentation du billet' && lots.every(l => !Number(l.valeur_euros)), JSON.stringify(lots).slice(0, 100))
    v(tag + ' demande : aucun pack ni tarif dans l’offre', !PRIX.test(row.offre || ''), row.offre)
    await p.screenshot({ path: `${OUT}/65-demande-envoyee-${tag}.png` })
    await ctx.close()

    // ---------- 3. PRO VALIDE : carte, puis editeur de lot et billets ----------
    ctx = await br.newContext({ viewport: { width: w, height: h } })
    await ctx.addInitScript(s => { try { localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.removeItem('flowin.rejoindre.brouillon.v1') } catch (e) {} }, SESSION(UID, MAIL))
    p = await ctx.newPage()
    await p.goto(BASE + `/pro/nouvelle?pro=pro-demo&type=rejoindre&se=${SE}`, { waitUntil: 'networkidle', timeout: 90000 })
    await p.waitForTimeout(1500)
    v(tag + ' pro validé : carte affichée', await p.locator('.leaflet-container').count() > 0)
    await debord(p, tag, 'pro valide carte')
    await p.screenshot({ path: `${OUT}/66-station-${tag}.png` })
    await p.locator('[data-suivant]').click()
    await p.waitForSelector('[data-editeur-lot]')
    await p.locator('[data-lot-description]').fill('')
    await p.locator('[data-valider-lot]').click()
    v(tag + ' éditeur : lot vide bloqué (« Décrivez votre lot. »)', (await p.locator('.rj-err').innerText().catch(() => '')).includes('Décrivez votre lot'))
    await p.locator('[data-lot-description]').fill('Un bon de test')
    await p.locator('[data-lot-conditions]').fill('Valable en boutique')
    await p.locator('[data-valider-lot]').click()
    await p.waitForSelector('[data-mes-billets]')
    v(tag + ' pro : écran Mes billets, 1 billet', await p.locator('[data-billet]').count() === 1)
    await p.screenshot({ path: `${OUT}/67-pro-billets-${tag}.png` })
    // sans lot : simplement visible
    await p.getByRole('button', { name: '← Retour' }).click()
    await p.locator('[data-sans-lot-choix]').click()
    await p.locator('[data-valider-lot]').click()
    v(tag + ' sans lot : aucun billet, visible sur la carte', (await p.locator('[data-mes-billets]').innerText()).includes('Aucun billet'))
    await ctx.close()
  }
  await br.close(); await pool.end(); console.log('KO=' + ko); process.exit(ko)
})()
