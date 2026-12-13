// supabase/functions/mail-participant/index.ts — e-mail au participant : gain à retirer ou ticket de tirage (13/12/2026).
//
// Sécurité : la fonction ne reçoit AUCUNE adresse. Elle reçoit la preuve d'une partie :
//   * { retrait_token }                : jeton de retrait d'un gain (table tirages) ; ou
//   * { joueur_id, ticket_code }       : le couple doit exister dans participations.
// L'adresse est relue en base (joueurs.email, sinon tirages.joueur_email pour un gain) et l'envoi n'a lieu
// qu'à elle. Une seule fois par ticket / par lot (table mails_participant, ligne réservée AVANT l'envoi,
// libérée si l'envoi échoue). Pas d'adresse = pas d'e-mail. Expéditeur : Gmail, repli Resend (_shared/mailer.ts).
// Texte du gain : repris de public/nds/mail-gagnant.js (ton chaleureux, tutoiement, 3 étapes).
// Aucun secret dans ce fichier : clés fournies par Supabase aux fonctions edge.
import { canal, envoyerEmail } from "../_shared/mailer.ts";

const SITE = Deno.env.get("SITE_ORIGIN") || "https://flowin-events.vercel.app";
const URL_BASE = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const H = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const rep = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const q = encodeURIComponent;

// deno-lint-ignore no-explicit-any
async function lire(chemin: string): Promise<any[]> {
  const r = await fetch(URL_BASE + "/rest/v1/" + chemin, { headers: H });
  if (!r.ok) return [];
  const j = await r.json().catch(() => []);
  return Array.isArray(j) ? j : [];
}
function dateFr(d: string | null | undefined): string {
  if (!d) return "";
  const p = String(d).slice(0, 10).split("-");
  return p.length === 3 ? `${parseInt(p[2], 10)}/${p[1]}/${p[0]}` : "";
}
function prenomDe(nom: string): string { return String(nom || "").trim().split(/\s+/)[0] || ""; }

/** Réserve la ligne « déjà envoyé ». false = déjà réservée (donc déjà envoyée). */
async function reserver(cle: string, joueurId: string | null, genre: string): Promise<boolean> {
  const r = await fetch(URL_BASE + "/rest/v1/mails_participant", {
    method: "POST", headers: { ...H, Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ cle, joueur_id: joueurId, genre }),
  });
  if (!r.ok) throw new Error("marqueur indisponible (" + r.status + ")");
  const j = await r.json().catch(() => []);
  return Array.isArray(j) && j.length > 0;
}
async function liberer(cle: string) {
  await fetch(URL_BASE + "/rest/v1/mails_participant?cle=eq." + q(cle), { method: "DELETE", headers: H }).catch(() => {});
}

function gabarit(titre: string, corpsHtml: string, boutons: { href: string; label: string; clair?: boolean }[]): string {
  const btn = boutons.map((b) => `<a href="${esc(b.href)}" style="display:block;margin:10px 0 0;padding:14px 18px;border-radius:14px;text-align:center;font-weight:700;font-size:16px;text-decoration:none;${b.clair ? "background:#EFF3FE;color:#2746A6" : "background:#2746A6;color:#ffffff"}">${esc(b.label)}</a>`).join("");
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f1ede6;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#16203A">
<div style="max-width:520px;margin:0 auto;padding:20px 16px">
<div style="background:#ffffff;border-radius:20px;overflow:hidden">
<div style="background:#2746A6;padding:18px 22px;color:#fff"><img src="${SITE}/icon-fe-192.png" width="40" height="40" alt="Flowin" style="vertical-align:middle;border-radius:10px"> <span style="font-size:18px;font-weight:800;vertical-align:middle;margin-left:8px">Flowin Event</span></div>
<div style="padding:22px">
<h1 style="font-size:22px;line-height:1.25;margin:0 0 12px">${esc(titre)}</h1>
${corpsHtml}${btn}
</div></div>
<p style="font-size:12.5px;color:#5a6071;text-align:center;margin:14px 8px 0">Tes données restent chez Flowin : elles ne sont ni échangées ni vendues.<br>flowinevent@gmail.com</p>
</div></body></html>`;
}
const ligne = (k: string, v: string) => v ? `<tr><td style="padding:6px 0;color:#5a6071;font-size:14px">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:700;font-size:15px">${esc(v)}</td></tr>` : "";

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return rep({ ok: false, error: "POST uniquement" }, 405);
  if (!URL_BASE || !SERVICE) return rep({ ok: false, error: "configuration serveur incomplète" }, 500);
  // deno-lint-ignore no-explicit-any
  let body: any = {};
  try { body = await req.json(); } catch { return rep({ ok: false, error: "JSON invalide" }, 400); }
  const token = String(body.retrait_token || "").trim();
  const joueurIdIn = String(body.joueur_id || "").trim();
  const ticketIn = String(body.ticket_code || "").trim();

  let cle = "", genre = "ticket", joueurId: string | null = null, email = "", nomComplet = "";
  let lot = "", code = "", commerce = "", expire = "", tirage = "", billet = "", jeu = "";

  if (token) {
    if (token.length < 8 || token.length > 120) return rep({ ok: false, error: "jeton invalide" }, 400);
    const t = (await lire("tirages?select=joueur_id,joueur_email,joueur_nom,ticket_code,lot_nom,valable_jusqu_au,event_id,super_event_id&retrait_token=eq." + q(token) + "&limit=1"))[0];
    if (!t) return rep({ ok: false, error: "jeton inconnu" }, 404);
    genre = "lot"; cle = "lot:" + token; joueurId = t.joueur_id || null;
    lot = String(t.lot_nom || ""); code = String(t.ticket_code || ""); nomComplet = String(t.joueur_nom || "");
    email = String(t.joueur_email || "").trim();
    expire = String(t.valable_jusqu_au || "");
    billet = SITE + "/nds/billets-partenaires.html?t=" + q(token);
    const rl = await fetch(URL_BASE + "/rest/v1/rpc/consulter_lot", { method: "POST", headers: H, body: JSON.stringify({ p_token: token }) });
    const l = rl.ok ? await rl.json().catch(() => null) : null;
    if (l && l.ok) {
      commerce = String(l.partenaire_nom || "");
      if (!expire && l.operation_fin) expire = String(l.operation_fin);
      jeu = String(l.operation_nom || "");
    }
    if (!commerce && t.event_id) {
      const e = (await lire("events?select=nom,pro_id&id=eq." + q(t.event_id) + "&limit=1"))[0];
      if (e) { jeu = jeu || String(e.nom || "").replace(/^Jeu\s+/i, ""); if (e.pro_id) { const p = (await lire("pros?select=nom&id=eq." + q(e.pro_id) + "&limit=1"))[0]; commerce = String(p?.nom || ""); } }
    }
  } else if (UUID.test(joueurIdIn) && ticketIn) {
    const p = (await lire("participations?select=event_id,ticket_code&joueur_id=eq." + joueurIdIn + "&ticket_code=eq." + q(ticketIn) + "&limit=1"))[0];
    if (!p) return rep({ ok: false, error: "partie introuvable" }, 404);
    cle = "ticket:" + ticketIn; joueurId = joueurIdIn; code = ticketIn;
    const e = p.event_id ? (await lire("events?select=nom,pro_id,date_f,cfg&id=eq." + q(p.event_id) + "&limit=1"))[0] : null;
    if (e) {
      jeu = String(e.nom || "").replace(/^Jeu\s+/i, "");
      const cfg = e.cfg || {};
      tirage = String(cfg.tirageDate || cfg.tirage?.date || cfg.drawDate || "");
      if (/^\d{4}-\d{2}-\d{2}/.test(tirage)) tirage = dateFr(tirage);
      if (e.pro_id) { const pr = (await lire("pros?select=nom&id=eq." + q(e.pro_id) + "&limit=1"))[0]; commerce = String(pr?.nom || ""); }
    }
  } else {
    return rep({ ok: false, error: "preuve de partie requise (retrait_token, ou joueur_id et ticket_code)" }, 403);
  }

  // L'adresse vient TOUJOURS de la base, jamais de la requête.
  if (joueurId) {
    const j = (await lire("joueurs?select=email,prenom,nom&id=eq." + joueurId + "&limit=1"))[0];
    if (j) { if (j.email) email = String(j.email).trim(); if (!nomComplet) nomComplet = [j.prenom, j.nom].filter(Boolean).join(" "); }
  }
  if (!email || !MAIL.test(email)) return rep({ ok: true, envoye: false, raison: "pas_adresse" });
  if (canal() === "aucun") return rep({ ok: false, error: "aucun canal e-mail configuré" }, 200);

  let ok: boolean;
  try { ok = await reserver(cle, joueurId, genre); } catch (e) { return rep({ ok: false, error: String(e) }, 500); }
  if (!ok) return rep({ ok: true, envoye: false, raison: "deja_envoye" });

  const prenom = prenomDe(nomComplet);
  const salut = prenom ? `Bonjour ${esc(prenom)},` : "Bonjour,";
  let sujet: string, html: string;
  if (genre === "lot") {
    sujet = "Flowin Event : bravo, tu as gagné" + (lot ? " " + lot : "") + " !";
    const exp = dateFr(expire);
    html = gabarit("Bravo, c'est gagné !", `<p style="font-size:15.5px;line-height:1.5;margin:0 0 12px">${salut}<br>Tu as gagné${jeu ? " au jeu " + esc(jeu) : ""} :</p>
<div style="background:#FFF1E8;border-radius:14px;padding:14px 16px;margin:0 0 12px"><div style="font-size:19px;font-weight:800">${esc(lot || "ton lot")}</div>${commerce ? `<div style="font-size:14px;color:#5a6071;margin-top:2px">chez ${esc(commerce)}</div>` : ""}</div>
<table style="width:100%;border-collapse:collapse;margin:0 0 6px">${ligne("N° de billet", code)}${ligne("Valable jusqu'au", exp)}</table>
<p style="font-size:14.5px;line-height:1.5;margin:10px 0 0"><b>En 3 étapes :</b><br>1. Rends-toi chez ${esc(commerce || "notre commerçant partenaire")}<br>2. Présente ton billet, papier ou écran<br>3. Le commerçant scanne le QR code et valide : c'est tout</p>`,
      [{ href: billet, label: "Voir mon billet" }, { href: SITE + "/moi", label: "Mon espace Flowin", clair: true }]);
  } else {
    sujet = "Flowin Event : ton ticket est enregistré";
    html = gabarit("Ton ticket est enregistré", `<p style="font-size:15.5px;line-height:1.5;margin:0 0 12px">${salut}<br>Merci d'avoir joué${commerce ? " chez " + esc(commerce) : ""}. Ton ticket participe au tirage au sort.</p>
<table style="width:100%;border-collapse:collapse;margin:0 0 6px">${ligne("N° de ticket", code)}${ligne("Jeu", jeu)}${ligne("Tirage au sort", tirage)}</table>
<p style="font-size:14.5px;line-height:1.5;margin:10px 0 0">Si tu gagnes, on te prévient ici, et ton billet t'attend dans ton espace.</p>`,
      [{ href: SITE + "/moi", label: "Retrouver mon ticket" }]);
  }

  const r = await envoyerEmail({ to: [email], subject: sujet, html });
  if (!r.ok) { await liberer(cle); return rep({ ok: false, envoye: false, error: r.error || "échec d'envoi" }, 502); }
  return rep({ ok: true, envoye: true, via: r.via, genre });
});
