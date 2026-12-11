// supabase/functions/_shared/gabaritComptePret.ts : e-mail « <Prénom>, ton compte Flowin est prêt » + PDF personnel (11/12/2026).
// Utilisé par supabase/functions/envoi-compte-pret/index.ts. Le bloc ci-dessous est la copie exacte de celui de
// admin/lib/compteParticipant.ts (aperçu du Super Admin) : voir son en-tête. Aucun secret, aucun appel réseau.
// deno-lint-ignore-file no-explicit-any

/* ═══ GABARIT COMMUN : DÉBUT ═══
   Ce bloc existe À L'IDENTIQUE dans admin/lib/compteParticipant.ts (aperçu du Super Admin) et dans
   supabase/functions/_shared/gabaritComptePret.ts (envoi réel, fonction envoi-compte-pret).
   Toute modification se fait dans les DEUX fichiers. Contrôle : node scripts/controle/gabarit-compte-pret.mjs
   (échoue si les deux blocs diffèrent). Aucun import, aucun appel réseau : fonctions pures. */
export type PersonneGabarit = { prenom: string; nom: string; email: string }
/** liaison : le petit mot avant le nom (« à », « au », « aux »), lu en base avec le nom de l'événement. */
export type OptionsGabarit = { site: string; liaison: string; nomEvenement: string; avecPdf: boolean }
export const NOM_PDF = 'Mon-compte-Flowin.pdf'
export const gabaritLienCompte = (site: string, jeton: string) => `${site}/moi/lien?j=${encodeURIComponent(jeton)}`
export const gabaritLienDesinscription = (site: string, jeton: string) => `${site}/moi/desinscription?j=${encodeURIComponent(jeton)}`
export const gabaritObjet = (d: { prenom: string }) => (d.prenom ? `${d.prenom}, ton compte Flowin est prêt` : 'Ton compte Flowin est prêt')

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const MARINE = '#1B3A5C', ORANGE = '#EA580C', GRIS = '#5B6B7C', SABLE = '#F6F3EE'

/** Corps HTML de l'e-mail (tableaux et styles en ligne : lisible dans Gmail, Outlook, iPhone). */
export function gabaritHtml(d: PersonneGabarit, jeton: string, o: OptionsGabarit): string {
  const titre = d.prenom ? `Ton compte est créé,<br>${esc(d.prenom)}` : 'Ton compte est créé'
  const etape = (n: string, t: string) => `<tr><td style="width:22px;vertical-align:top;color:${ORANGE};font-weight:800;font-size:15px;padding:0 0 10px">${n}</td><td style="font-size:15px;line-height:1.45;padding:0 0 10px;color:${MARINE}">${t}</td></tr>`
  /* Sans PDF joint (échec de fabrication côté envoi) : la ligne « Pièce jointe » disparaît, l'e-mail ne promet rien de faux. */
  const pieceJointe = o.avecPdf ? `<tr><td style="padding:14px 28px 22px"><div style="border-radius:14px;background:${SABLE};padding:12px 14px;font-size:13px">Pièce jointe : <b>${NOM_PDF}</b> (ton QR de connexion, valable 30 jours)</div></td></tr>` : `<tr><td style="padding:0 28px 12px"></td></tr>`
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(gabaritObjet(d))}</title></head>
<body style="margin:0;padding:0;background:${SABLE};font-family:Inter,Arial,Helvetica,sans-serif;color:${MARINE}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SABLE}"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #E2DED8">
<tr><td style="background:${MARINE};color:#ffffff;padding:28px 28px 26px">
<div style="font-size:28px;font-weight:800;letter-spacing:-0.02em">Flow<span style="color:${ORANGE}">in</span></div>
<div style="font-size:28px;font-weight:800;line-height:1.1;margin-top:12px">${titre}</div>
<div style="font-size:15px;line-height:1.5;opacity:.88;margin-top:12px">Suite à ta participation ${esc(o.liaison)} ${esc(o.nomEvenement)}, ton espace Flowin t'attend : tes tickets, tes gains et la carte des commerces.</div>
</td></tr>
<tr><td style="padding:24px 28px 8px"><table role="presentation" cellpadding="0" cellspacing="0">
${etape('1', 'Joue dans les commerces Flowin près de chez toi')}${etape('2', 'Gagne des cadeaux chez tes commerces de proximité')}${etape('3', 'Découvre les offres flash et les nouveautés')}
</table></td></tr>
<tr><td style="padding:8px 28px 6px" align="center"><a href="${esc(gabaritLienCompte(o.site, jeton))}" style="display:block;background:${ORANGE};color:#ffffff;text-decoration:none;font-weight:800;font-size:17px;line-height:56px;border-radius:28px;text-align:center">Ouvrir mon compte</a></td></tr>
<tr><td style="padding:6px 28px 4px;font-size:13px;color:${GRIS};text-align:center">Installe-le sur ton téléphone en quelques gestes : plus rapide qu'une appli.</td></tr>
${pieceJointe}
<tr><td style="padding:14px 28px 22px;font-size:12px;color:${GRIS};line-height:1.5;border-top:1px solid #EEE9E2">Tes données restent chez Flowin : ni échangées, ni vendues. Ne plus recevoir nos messages : <a href="${esc(gabaritLienDesinscription(o.site, jeton))}" style="color:#C2410C">me désinscrire</a>.<br>Flowin Event · BAITA EURL</td></tr>
</table></td></tr></table></body></html>`
}

/** Matrice du QR (paquet qrcode, déjà dans le projet). */
export type ModulesQr = { size: number; get: (x: number, y: number) => boolean }

/* eslint-disable @typescript-eslint/no-explicit-any */
/** PDF A4 personnel (jsPDF). Renvoie le contenu binaire. Même mise en page que la maquette. */
export function pdfCompte(JsPDF: any, d: PersonneGabarit, url: string, qr: ModulesQr, apercu: boolean): ArrayBuffer {
  const doc = new JsPDF({ unit: 'pt', format: 'a4' })
  const W = 595, M = 48
  const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(30); doc.setTextColor(...rgb(MARINE)); doc.text('Flow', M, 84)
  doc.setTextColor(...rgb(ORANGE)); doc.text('in', M + doc.getTextWidth('Flow'), 84)
  doc.setTextColor(...rgb(MARINE)); doc.setFontSize(28); doc.text('Mon compte Flowin', M, 134)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(14); doc.setTextColor(...rgb(GRIS))
  doc.text([`${d.prenom} ${d.nom}`.trim(), d.email].filter(Boolean).join(' · '), M, 162)
  /* Bloc QR */
  doc.setFillColor(...rgb(SABLE)); doc.roundedRect(M, 186, W - 2 * M, 196, 16, 16, 'F')
  doc.setFillColor(255, 255, 255); doc.roundedRect(M + 20, 204, 160, 160, 10, 10, 'F')
  const cote = 140, pas = cote / qr.size, x0 = M + 30, y0 = 214
  doc.setFillColor(...rgb(MARINE))
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) doc.rect(x0 + x * pas, y0 + y * pas, pas + 0.15, pas + 0.15, 'F')
  doc.setTextColor(...rgb(MARINE)); doc.setFontSize(14)
  doc.text(doc.splitTextToSize("Scanne ce code avec ton téléphone : il ouvre ton compte, sans mot de passe.", 250), M + 200, 250)
  doc.setTextColor(...rgb(GRIS)); doc.setFontSize(12)
  doc.text(apercu ? 'APERÇU : le lien personnel est créé à l\'envoi.' : 'Lien personnel, valable 30 jours.', M + 200, 318)
  /* Installation */
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...rgb(GRIS)); doc.text('INSTALLER FLOWIN', M, 418)
  const carte = (x: number, t: string, s: string) => {
    doc.setDrawColor(226, 222, 216); doc.setLineWidth(1.2); doc.roundedRect(x, 432, 236, 72, 12, 12, 'S')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...rgb(MARINE)); doc.text(t, x + 14, 456)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.text(doc.splitTextToSize(s, 208), x + 14, 476)
  }
  carte(M, 'iPhone', 'Partager, puis « Sur l\'écran d\'accueil »')
  carte(M + 263, 'Android', 'Menu, puis « Installer l\'application »')
  /* Pied */
  doc.setFillColor(...rgb(MARINE)); doc.roundedRect(M, 700, W - 2 * M, 94, 16, 16, 'F')
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('Joue, gagne, découvre', M + 20, 730)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12)
  doc.text(doc.splitTextToSize('Les commerces Flowin sont sur la carte de ton compte : jeux, cadeaux et offres flash près de chez toi.', W - 2 * M - 40), M + 20, 752)
  if (apercu) { doc.setTextColor(...rgb(ORANGE)); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('APERÇU · non envoyé', W - M, 40, { align: 'right' }) }
  doc.setProperties({ title: 'Mon compte Flowin' })
  return doc.output('arraybuffer') as ArrayBuffer
}
/* ═══ GABARIT COMMUN : FIN ═══ */
