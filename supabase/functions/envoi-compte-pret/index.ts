// supabase/functions/envoi-compte-pret/index.ts : e-mail « <Prénom>, ton compte Flowin est prêt » (11/12/2026).
// Appelée par Super Admin › Commercial › Diffusion (admin/app/dashboard/diffusion-compte/page.tsx).
//
// ÉTAT : CODE SEULEMENT. Non déployée. Le SQL dont elle dépend n'est pas appliqué
// (sql/2026-12-09-liens-compte-participant.sql puis sql/2026-12-11-envoi-compte-pret.sql).
//
// GARDE-FOU : la fonction REFUSE d'envoyer tant que le secret COMPTE_PRET_ACTIF ne vaut pas exactement « oui ».
// Ce secret n'est défini nulle part : en l'état, aucun e-mail ne peut partir. Le poser demande le go de Romain
// (règle 6 de docs/ESSENTIEL.md). Sans lui, la fonction répond seulement l'état (mode à blanc : combien partiraient).
//
// Qui peut appeler : le Super Admin (son jeton est vérifié par la RPC est_super_admin) ou la clé service.
// Appel : POST { campagne, joueurs: [uuid...], action?: "etat" | "envoyer" | "test", max?: n }
//   - "etat" (défaut) : rien ne part ; renvoie actif, les compteurs et le nom de l'événement lu en base.
//   - "envoyer" : sert AU PLUS 20 joueurs par appel (une fonction Edge ne vit pas assez longtemps pour 300 envois
//     espacés de 400 ms) et renvoie le reste à faire ; la page enchaîne les appels jusqu'à la taille du paquet.
//   - "test" : UN e-mail à la boîte d'envoi elle-même (GMAIL_USER), lien d'aperçu, rien dans le journal.
// JAMAIS de destinataire pris dans la requête : la requête ne donne que des identifiants ; l'adresse, le prénom
// et le consentement sont relus en base (RPC compte_pret_reserver), qui écarte : sans consentement, désinscrits,
// adresses de test, sans e-mail, hors campagne, doublons, déjà envoyés.
// Idempotence : chaque joueur est RÉSERVÉ en base avant son envoi, puis noté (envoyé le, identifiant du message,
// ou erreur). Un joueur réservé sans résultat (arrêt brutal) reste « incertain » et n'est pas renvoyé tout seul.
// Plafond Gmail du jour (_shared/mailer.ts, 450) : arrêt net, les joueurs non servis sont rendus à la file.
// Canal : Gmail SMTP uniquement (pas de repli Resend pour cette campagne).
// Contenu : _shared/gabaritComptePret.ts, copie exacte du gabarit de l'aperçu (admin/lib/compteParticipant.ts).
// Marque visible : « Flowin Event ». Rien de propre à un événement ici : nom et liaison viennent de campagnes_compte.
// Aucun secret dans ce fichier. Les réponses ne contiennent jamais d'adresse e-mail.
// Déploiement (sur le go de Romain) : supabase functions deploy envoi-compte-pret   (vérification du jeton conservée)

import { canal, envoyerEmail, PLAFOND_JOUR } from "../_shared/mailer.ts";
import { gabaritHtml, gabaritLienCompte, gabaritObjet, NOM_PDF, pdfCompte } from "../_shared/gabaritComptePret.ts";
import QRCode from "npm:qrcode@1.5.4";

const SUPA_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const ACTIF = Deno.env.get("COMPTE_PRET_ACTIF") === "oui";
const SITE = (Deno.env.get("SITE_ORIGIN") || "https://flowin-events.vercel.app").replace(/\/+$/, "");
const BOITE = Deno.env.get("GMAIL_USER") || "";

export const LOT = 20; // joueurs servis par appel, au plus
const MAX_IDS = 5000;
const BUDGET_MS = 100_000; // au-delà, on rend la main (le reste est remis en file)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CAMPAGNE = /^[a-z0-9][a-z0-9-]{2,59}$/;

const CORS = {
  "Access-Control-Allow-Origin": "*", // l'accès repose sur le jeton du Super Admin, pas sur l'origine
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function rpc(nom: string, args: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: unknown }> {
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${nom}`, {
      method: "POST",
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    const t = await r.text();
    let data: unknown = null;
    try { data = t ? JSON.parse(t) : null; } catch { /* réponse non JSON */ }
    return { ok: r.ok, status: r.status, data };
  } catch (e) {
    console.error(`[envoi-compte-pret] ${nom}`, String(e));
    return { ok: false, status: 0, data: null };
  }
}

/** Vrai si l'appelant est la clé service, ou un Super Admin (son propre jeton est présenté à est_super_admin). */
async function autorise(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length < 20) return false;
  if (SERVICE && auth === `Bearer ${SERVICE}`) return true;
  if (!ANON) return false;
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/est_super_admin`, {
      method: "POST", headers: { apikey: ANON, Authorization: auth, "Content-Type": "application/json" }, body: "{}",
    });
    return r.ok && (await r.json().catch(() => false)) === true;
  } catch { return false; }
}

interface Etat {
  campagne: string; nom_evenement: string | null; liaison: string | null;
  a_envoyer: number; envoyes: number; erreurs: number; incertains: number; exclus: Record<string, number>;
}
interface Reserve { joueur_id: string; prenom: string; nom: string; email: string; jeton: string }

// deno-lint-ignore no-explicit-any
let JsPDF: any = null;
let pdfIndisponible = false;
/** PDF personnel en base64, ou null si la fabrication échoue (l'e-mail part alors sans la ligne « Pièce jointe »). */
async function pdfBase64(d: { prenom: string; nom: string; email: string }, url: string, apercu: boolean): Promise<string | null> {
  if (pdfIndisponible) return null;
  try {
    if (!JsPDF) JsPDF = (await import("npm:jspdf@2.5.2")).jsPDF;
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const buf = new Uint8Array(pdfCompte(JsPDF, d, url, { size: qr.modules.size, get: (x: number, y: number) => !!qr.modules.get(y, x) }, apercu));
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(bin);
  } catch (e) {
    console.error("[envoi-compte-pret] PDF indisponible, envoi sans pièce jointe", String(e));
    pdfIndisponible = true;
    return null;
  }
}

async function composer(d: { prenom: string; nom: string; email: string }, jeton: string, ev: { nom: string; liaison: string }, apercu: boolean) {
  const pdf = await pdfBase64(d, gabaritLienCompte(SITE, jeton), apercu);
  return {
    subject: gabaritObjet(d),
    html: gabaritHtml(d, jeton, { site: SITE, liaison: ev.liaison, nomEvenement: ev.nom, avecPdf: !!pdf }),
    attachments: pdf ? [{ filename: NOM_PDF, content: pdf }] : undefined,
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json(405, { ok: false, error: "POST uniquement" });
  if (!SUPA_URL || !SERVICE) return json(500, { ok: false, error: "configuration" });
  if (!(await autorise(req))) return json(403, { ok: false, error: "réservé au Super Admin" });

  let p: Record<string, unknown> = {};
  try { p = await req.json(); } catch { /* corps vide */ }
  const campagne = String(p.campagne ?? "");
  if (!CAMPAGNE.test(campagne)) return json(400, { ok: false, error: "campagne requise" });
  const joueurs = Array.from(new Set((Array.isArray(p.joueurs) ? p.joueurs : []).map((x) => String(x).toLowerCase()).filter((x) => UUID.test(x))));
  if (joueurs.length > MAX_IDS) return json(400, { ok: false, error: `trop de joueurs (maximum ${MAX_IDS})` });
  const action = p.action === "envoyer" || p.action === "test" ? p.action : "etat";

  const lireEtat = async (): Promise<Etat | null> => {
    const r = await rpc("compte_pret_etat", { p_campagne: campagne, p_joueurs: joueurs });
    return r.ok && r.data && typeof r.data === "object" ? r.data as Etat : null;
  };
  const etat = await lireEtat();
  const commun = { actif: ACTIF, canal: canal(), lot: LOT, plafond_jour: PLAFOND_JOUR, pdf: true };
  /* SQL non appliqué ou campagne inconnue : rien n'est possible, la page reste verrouillée. */
  if (!etat) return json(200, { ok: false, ...commun, actif: false, raison: "base non prête (SQL non appliqué ou campagne inconnue)" });
  const reponse = (extra: Record<string, unknown>, e: Etat = etat) => json(200, { ok: true, ...commun, etat: e, reste: e.a_envoyer, envoyes: 0, erreurs: 0, plafond: false, ...extra });

  /* Mode à blanc : état seulement. */
  if (action === "etat") return reponse({});

  /* GARDE-FOU : sans COMPTE_PRET_ACTIF = « oui », rien ne part. */
  if (!ACTIF) return reponse({ skipped: true, raison: "COMPTE_PRET_ACTIF absent : envoi désactivé" });
  if (canal() !== "gmail") return reponse({ skipped: true, raison: "canal Gmail absent : rien n'est envoyé" });
  const ev = { nom: String(etat.nom_evenement ?? "").trim(), liaison: String(etat.liaison ?? "").trim() };
  if (!ev.nom || !ev.liaison) return reponse({ skipped: true, raison: "nom de l'événement absent en base" });

  /* Envoi test : un seul e-mail, à la boîte d'envoi elle-même. Aucun joueur, aucun lien réel, rien au journal. */
  if (action === "test") {
    if (!BOITE) return reponse({ skipped: true, raison: "boîte d'envoi inconnue" });
    const d = { prenom: "", nom: "", email: BOITE };
    const m = await composer(d, "apercu", ev, true);
    const r = await envoyerEmail({ to: [BOITE], subject: "[Test] " + m.subject, html: m.html, attachments: m.attachments });
    return reponse({ test: true, envoyes: r.ok ? 1 : 0, erreurs: r.ok ? 0 : 1, plafond: r.error === "plafond_jour", pdf: !!m.attachments });
  }

  /* Envoi réel : réserver un petit lot, puis un e-mail individuel par joueur. */
  const max = Math.max(1, Math.min(LOT, Math.floor(Number(p.max) || LOT)));
  const res = await rpc("compte_pret_reserver", { p_campagne: campagne, p_joueurs: joueurs, p_max: max });
  if (!res.ok || !Array.isArray(res.data)) return json(502, { ok: false, ...commun, error: "réservation impossible" });
  const lot = res.data as Reserve[];
  const debut = Date.now();
  let envoyes = 0, erreurs = 0, plafond = false, raison = "", avecPdf = true;
  const aRendre: string[] = [];

  for (let i = 0; i < lot.length; i++) {
    const j = lot[i];
    if (plafond || raison || Date.now() - debut > BUDGET_MS) { aRendre.push(j.joueur_id); continue; }
    const m = await composer(j, j.jeton, ev, false);
    if (!m.attachments) avecPdf = false;
    const r = await envoyerEmail({ to: [j.email], subject: m.subject, html: m.html, attachments: m.attachments });
    if (r.ok) {
      envoyes++;
      await rpc("compte_pret_marquer", { p_campagne: campagne, p_joueur: j.joueur_id, p_message_id: r.id || "", p_erreur: null });
    } else if (r.skipped) {
      /* Rien n'a été tenté pour ce joueur : plafond du jour, ou canal absent. On le rend, on arrête net. */
      aRendre.push(j.joueur_id);
      if (r.error === "plafond_jour") plafond = true; else raison = "canal d'envoi indisponible";
    } else {
      erreurs++;
      await rpc("compte_pret_marquer", { p_campagne: campagne, p_joueur: j.joueur_id, p_message_id: "", p_erreur: r.error || "erreur d'envoi" });
    }
  }
  if (aRendre.length) await rpc("compte_pret_liberer", { p_campagne: campagne, p_joueurs: aRendre });

  const apres = (await lireEtat()) || etat;
  console.log(`[envoi-compte-pret] ${campagne} : ${envoyes} envoyés, ${erreurs} erreurs, ${aRendre.length} rendus, reste ${apres.a_envoyer}${plafond ? ", plafond du jour atteint" : ""}`);
  return reponse({
    envoyes, erreurs, plafond, pdf: avecPdf,
    raison: plafond ? `Plafond du jour atteint (${PLAFOND_JOUR} e-mails) : reprise possible demain.` : raison || undefined,
  }, apres);
});
