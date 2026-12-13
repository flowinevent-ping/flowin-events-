// Test de bout en bout des routes /api/jeffrey/* (contrat 2) contre une FAUSSE base locale (jamais la vraie).
//   1) node admin/scripts/tester-jeffrey-sauvegarde.mjs   (lance la fausse base, démarre « next dev » dessus, déroule les contrôles)
import http from 'node:http'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'

const CLE = 'cle-de-test-cle-de-test-cle-de-test-0123'
const PORT_BASE = 54399, PORT_APP = 3111
let sauvegardeInstallee = true
const commande = { id: 'AM-20261201-AAAAAAAA', created_at: '2026-12-01T09:00:00Z', statut: 'payee', raison_sociale: 'TEST Boulangerie du Port', enseigne: 'Au Bon Pain', siret: '12345678900012', adresse: '1 quai du Port', cp: '06000', ville: 'Nice', contact_nom: 'Mme Test', email: 'qa+test@example.com', tel: '0600000000', nb_boutiques: 1, offre: 'annuelle', engagement_mois: 12, kit: 'digital', opt_quiz_qte: 0, opt_bonus_qte: 0, type_commande: 'premiere', montant_ht: 445, montant_tva: 89, montant_ttc: 534, mode_paiement: 'virement', cgv_acceptee: true, cgv_version: 'cgv-2026-11-10', signataire_nom: 'Mme Test', signature_acceptee: true, signature_horodatage: '2026-12-01T09:05:00Z' }
const facture = { numero: 'FL-AM-2026-00001', commande_id: commande.id, objet: 'commande', emise_le: '2026-12-01T10:00:00Z', payee_le: '2026-12-01T09:59:00Z', mode_paiement: 'virement', client: { raison_sociale: 'TEST Boulangerie du Port', siret: '12345678900012', adresse: '1 quai du Port', cp: '06000', ville: 'Nice', contact_nom: 'Mme Test', email: 'qa+test@example.com' }, lignes: [{ lib: 'Formule annuelle Flowin, jeu d\'animation', det: 'Engagement 12 mois', q: 1, ht: 445 }], montant_ht: 445, montant_tva: 89, montant_ttc: 534 }
const docFacture = { type: 'facture', id_externe: facture.numero, ref_externe: facture.numero, definitif: true, date_emission: '2026-12-01', objet: 'Animation magasin', ht: 445, tva: 89, ttc: 534, statut: 'payee', lignes: [], modifie_le: '2026-12-01T10:00:00.000000Z', numero_jeffrey: null, client: { raison_sociale: 'TEST Boulangerie du Port', email: 'qa+test@example.com' } }
const docContrat = { type: 'bon_commande', id_externe: commande.id, ref_externe: commande.id, definitif: true, date_emission: '2026-12-01', signe_le: '2026-12-01T09:05:00Z', version: 'cgv-2026-11-10', objet: 'Bon de commande', ht: 445, tva: 89, ttc: 534, statut: 'payee', modifie_le: '2026-12-01T09:05:00.000000Z', _piece: 'contrat', client: { raison_sociale: 'TEST Boulangerie du Port', email: 'qa+test@example.com' } }
const docBonNds = { type: 'bon_commande', id_externe: 'bon-1', ref_externe: 'bon-1', definitif: true, date_emission: '2026-12-03', objet: 'Pack Or', ht: 259, tva: 51.8, ttc: 310.8, statut: 'envoye', modifie_le: '2026-12-03T10:00:00.000000Z', client: { raison_sociale: 'TEST Station A', email: 'station@test.fr' } }
const comptes = [{ id_externe: 'pro:pro-42', type: 'B2B', raison_sociale: 'TEST Boulangerie du Port', email: 'qa+test@example.com', modifie_le: '2026-12-01T09:10:00.000000Z', champs: { role: 'pro' } }]

const baseFausse = http.createServer((req, res) => {
  let corps = ''
  req.on('data', (c) => (corps += c))
  req.on('end', () => {
    const fn = req.url.split('/rpc/')[1]
    const p = corps ? JSON.parse(corps) : {}
    const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (p.p_cle !== CLE) return json(200, { ok: false, erreur: 'refuse' })
    if (fn === 'jeffrey_export_cle') return json(200, { contrat: 1, source: 'FLWE', genere_le: '2026-12-13T21:00:00Z', documents: [docFacture], suivant: null })
    if (fn === 'jeffrey_sauvegarde_cle') return sauvegardeInstallee ? json(200, { contrat: 2, source: 'FLWE', genere_le: '2026-12-13T21:00:00Z', documents: [JSON.parse(JSON.stringify(docContrat)), docBonNds], suivant: '2026-12-20T00:00:00.000000Z' }) : json(404, { message: 'function not found' })
    if (fn === 'jeffrey_comptes_cle') return sauvegardeInstallee ? json(200, { contrat: 2, source: 'FLWE', ressource: 'comptes', genere_le: '2026-12-13T21:00:00Z', comptes, suivant: null }) : json(404, { message: 'function not found' })
    if (fn === 'jeffrey_piece_cle') {
      if (p.p_id === 'contrat:' + commande.id) return json(200, { ok: true, type: 'contrat', ligne: commande })
      if (p.p_id === 'facture:' + facture.numero) return json(200, { ok: true, type: 'facture', ligne: facture })
      return json(200, { ok: false, erreur: p.p_id.startsWith('bon:') ? 'type_inconnu' : 'introuvable' })
    }
    return json(404, { message: 'inconnue ' + fn })
  })
}).listen(PORT_BASE)

let nb = 0
function verifier(cond, libelle, detail) { if (!cond) { console.error('ECHEC - ' + libelle + (detail !== undefined ? ' :: ' + JSON.stringify(detail).slice(0, 300) : '')); app.kill(); baseFausse.close(); process.exit(1) } nb++ }
const sha = (b) => createHash('sha256').update(b).digest('hex')
const app = spawn('npx', ['next', 'dev', '-p', String(PORT_APP)], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PORT_BASE}`, NEXT_PUBLIC_SUPABASE_ANON: 'cle-publique-de-test' }, cwd: new URL('..', import.meta.url).pathname })
app.stdout.on('data', () => {}); app.stderr.on('data', () => {})

async function appel(chemin, cle = CLE) {
  return fetch(`http://127.0.0.1:${PORT_APP}${chemin}`, { headers: cle ? { Authorization: 'Bearer ' + cle } : {} })
}
async function attendre() { for (let i = 0; i < 90; i++) { try { await fetch(`http://127.0.0.1:${PORT_APP}/api/jeffrey/export`); return } catch { await new Promise((r) => setTimeout(r, 1000)) } } throw new Error('l\'application ne démarre pas') }

try {
  await attendre()
  // 1. Sécurité
  verifier((await appel('/api/jeffrey/export', null)).status === 401, 'export sans clé : 401')
  verifier((await appel('/api/jeffrey/export', 'mauvaise-cle-mauvaise-cle-mauvaise-cle-1')).status === 401, 'export mauvaise clé : 401')
  verifier((await appel('/api/jeffrey/piece?id=contrat:' + commande.id, null)).status === 401, 'fichier sans clé : 401')
  verifier((await appel('/api/jeffrey/piece?id=contrat:' + commande.id, 'mauvaise-cle-mauvaise-cle-mauvaise-cle-1')).status === 401, 'fichier mauvaise clé : 401')
  verifier((await appel('/api/jeffrey/export?ressource=comptes', 'mauvaise-cle-mauvaise-cle-mauvaise-cle-1')).status === 401, 'comptes mauvaise clé : 401')
  verifier((await appel('/api/jeffrey/piece?id=../../etc/passwd')).status === 400, 'fichier : identifiant invalide refusé')
  verifier((await appel('/api/jeffrey/piece?id=contrat:AM-20261299-ZZZZZZZZ')).status === 404, 'fichier : commande inconnue 404')
  verifier((await appel('/api/jeffrey/export?depuis=pas-une-date')).status === 400, 'export : date invalide 400')

  // 2. Documents contrat 2
  const r = await appel('/api/jeffrey/export'); const page = await r.json()
  verifier(r.status === 200 && page.contrat === 2 && page.source === 'FLWE', 'export : contrat 2', page)
  verifier(page.documents.length === 3, 'export : facture + contrat signé + bon NDS', page.documents.map((d) => d.id_externe))
  verifier(page.documents.every((d, i, t) => i === 0 || String(t[i - 1].modifie_le) <= String(d.modifie_le)), 'export : trié par date')
  verifier(page.suivant === '2026-12-20T00:00:00.000000Z', 'export : curseur = la plus proche des deux dates', page.suivant)
  verifier(!JSON.stringify(page).includes('_piece'), 'export : repère interne jamais exposé')
  const dContrat = page.documents.find((d) => d.id_externe === commande.id), dFact = page.documents.find((d) => d.type === 'facture'), dNds = page.documents.find((d) => d.id_externe === 'bon-1')
  verifier(dContrat.pieces?.length === 1 && dFact.pieces?.length === 1 && !dNds.pieces, 'export : fichier annoncé pour le contrat et la facture, pas pour le bon NDS')
  verifier(dContrat.pieces[0].url === '/api/jeffrey/piece?id=contrat%3A' + commande.id, 'export : adresse relative du fichier', dContrat.pieces[0].url)

  // 3. Fichiers : octets reproductibles, somme annoncée = somme réelle
  for (const d of [dContrat, dFact]) {
    const p = d.pieces[0]
    const f1 = await appel(p.url); const o1 = Buffer.from(await f1.arrayBuffer())
    const f2 = await appel(p.url); const o2 = Buffer.from(await f2.arrayBuffer())
    verifier(f1.status === 200 && f1.headers.get('content-type') === 'application/pdf', 'fichier ' + p.nom + ' : 200 application/pdf')
    verifier(o1.subarray(0, 5).toString() === '%PDF-' && o1.length > 3000, 'fichier ' + p.nom + ' : vrai PDF', o1.length)
    verifier(o1.equals(o2), 'fichier ' + p.nom + ' : deux appels, octets identiques')
    verifier(sha(o1) === p.sha256, 'fichier ' + p.nom + ' : somme SHA-256 annoncée = somme réelle')
  }
  verifier(dContrat.pieces[0].nom === 'contrat-flowin-' + commande.id + '.pdf' && dFact.pieces[0].nom === 'facture-' + facture.numero + '.pdf', 'noms de fichiers')

  // 4. Comptes
  const rc = await appel('/api/jeffrey/export?ressource=comptes'); const c = await rc.json()
  verifier(rc.status === 200 && c.ressource === 'comptes' && c.comptes.length === 1, 'comptes : 1 pro', c)

  // 5. SQL du 13/12 pas encore appliqué : l'export répond comme avant, les comptes disent clairement non
  sauvegardeInstallee = false
  const v1 = await (await appel('/api/jeffrey/export')).json()
  verifier(v1.contrat === 1 && v1.documents.length === 1 && v1.documents[0].type === 'facture', 'base sans la sauvegarde : contrat 1, factures seules', v1)
  const rc2 = await appel('/api/jeffrey/export?ressource=comptes')
  verifier(rc2.status === 400, 'base sans la sauvegarde : comptes = 400 explicite', rc2.status)

  console.log('OK - routes Flowin Event contrat 2 : ' + nb + ' vérifications passent')
} catch (e) { console.error('ECHEC inattendu :', e.message); process.exitCode = 1 }
app.kill(); baseFausse.close()
setTimeout(() => process.exit(process.exitCode || 0), 500)
