// supabase/functions/notify-bienvenue-pro/index.ts — e-mail de bienvenue d'un pro qui rejoint un super event (10/12/2026).
//
// ÉTAT : CODE SEULEMENT. Non déployée, non branchée (aucun trigger, aucun webhook, aucun appel depuis l'application).
//
// GARDE-FOU : la fonction REFUSE d'envoyer tant que le secret BIENVENUE_PRO_ACTIF ne vaut pas exactement « oui ».
// Ce secret n'est défini nulle part (ni Supabase, ni Vercel) : en l'état, aucun e-mail ne peut partir. Le mettre
// à « oui » demande le go de Romain (règle 6 de docs/ESSENTIEL.md). Sans le secret, la fonction renvoie seulement
// l'aperçu (sujet + HTML) pour relecture.
//
// Appel : POST { pro_id, super_event_id } ou { event_id } (l'animation du pro rattachée au super event).
// Réservé à la clé service (en-tête Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>).
// Tout est lu en base : super_events.nom, pros.nom, pros.contact (prénom = premier mot), pros.email.
// Rien n'est pris dans la requête pour le destinataire (pas de relais ouvert).
// JAMAIS de mot de passe dans l'e-mail : le pro utilise « Mot de passe oublié ? » s'il ne l'a plus.
// Marque visible : « Flowin Event ». Aucun secret dans ce fichier.

import { envoyerEmail } from "../_shared/mailer.ts";

const SUPA_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ACTIF = Deno.env.get("BIENVENUE_PRO_ACTIF") === "oui";

const ESPACE = "https://flowin-events.vercel.app/pro/connexion";
/* Page existante app/pro/connexion : ?oubli=1 ouvre directement « Mot de passe oublié ». */
const OUBLI = "https://flowin-events.vercel.app/pro/connexion?oubli=1";

function esc(v: unknown): string {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function lire(table: string, filtre: string, champs: string): Promise<Record<string, unknown> | null> {
  const r = await fetch(`${SUPA_URL}/rest/v1/${table}?${filtre}&select=${champs}&limit=1`, {
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
  });
  if (!r.ok) return null;
  const j = await r.json().catch(() => []);
  return Array.isArray(j) && j.length ? j[0] as Record<string, unknown> : null;
}

export interface DonneesBienvenue { prenom: string; commerce: string; superEvent: string; email: string }

/** Construit l'e-mail (sujet + HTML). Prénom absent : le sujet commence par le commerce, rien n'est inventé. */
export function construireEmail(d: DonneesBienvenue): { subject: string; html: string } {
  const subject = (d.prenom ? d.prenom + ", " : "") + d.commerce + " participe à " + d.superEvent;
  const bouton = 'display:inline-block;background:#C2410C;color:#fff;text-decoration:none;font-weight:800;padding:13px 24px;border-radius:999px;font-size:15px';
  const html =
    '<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#1B3A5C">' +
    '<div style="height:4px;background:linear-gradient(90deg,#C2410C,#F97316);border-radius:4px"></div>' +
    '<p style="font-size:16px;line-height:1.5;margin:22px 0 6px">' + (d.prenom ? "Bonjour " + esc(d.prenom) + "," : "Bonjour,") + "</p>" +
    '<p style="font-size:16px;line-height:1.5;margin:0 0 18px"><b>' + esc(d.commerce) + "</b> participe à <b>" + esc(d.superEvent) + "</b>.</p>" +
    '<p style="font-size:14px;margin:0 0 4px;color:#5a6b80">Votre identifiant</p>' +
    '<p style="font-size:16px;font-weight:700;margin:0 0 20px">' + esc(d.email) + "</p>" +
    '<p style="margin:0 0 18px"><a href="' + ESPACE + '" style="' + bouton + '">Ouvrir mon espace</a></p>' +
    '<p style="font-size:14px;line-height:1.5;margin:0 0 6px">Gardez cette adresse : <a href="' + ESPACE + '" style="color:#C2410C">' + ESPACE.replace("https://", "") + "</a></p>" +
    '<p style="font-size:14px;margin:0 0 18px"><a href="' + OUBLI + '" style="color:#C2410C">Mot de passe oublié ?</a></p>' +
    '<p style="font-size:14px;line-height:1.5;margin:0 0 22px">Dans votre espace : votre QR à imprimer, votre lien digital, vos billets.</p>' +
    '<p style="font-size:14px;font-weight:800;margin:0">Flowin Event</p>' +
    "</div>";
  return { subject, html };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return json(405, { error: "POST uniquement" });
  const auth = req.headers.get("Authorization") || "";
  if (!SERVICE || auth !== `Bearer ${SERVICE}`) return json(401, { error: "réservé à la clé service" });

  let p: Record<string, unknown> = {};
  try { p = await req.json(); } catch { /* corps vide */ }
  let proId = String(p.pro_id ?? "");
  let seId = String(p.super_event_id ?? "");
  if ((!proId || !seId) && p.event_id) {
    const ev = await lire("events", "id=eq." + encodeURIComponent(String(p.event_id)), "pro_id,super_event_id");
    proId = proId || String(ev?.pro_id ?? "");
    seId = seId || String(ev?.super_event_id ?? "");
  }
  if (!proId || !seId) return json(400, { error: "pro_id et super_event_id requis" });

  const [pro, se] = await Promise.all([
    lire("pros", "id=eq." + encodeURIComponent(proId), "nom,contact,email"),
    lire("super_events", "id=eq." + encodeURIComponent(seId), "nom"),
  ]);
  const commerce = String(pro?.nom ?? "").trim();
  const email = String(pro?.email ?? "").trim();
  const superEvent = String(se?.nom ?? "").trim();
  if (!commerce || !email || !superEvent) return json(422, { error: "données manquantes en base (pros.nom, pros.email ou super_events.nom)" });
  const prenom = String(pro?.contact ?? "").trim().split(/\s+/)[0] || "";

  const mail = construireEmail({ prenom, commerce, superEvent, email });

  /* GARDE-FOU : sans BIENVENUE_PRO_ACTIF = « oui », rien ne part (aperçu seulement). */
  if (!ACTIF) return json(200, { ok: false, skipped: true, raison: "BIENVENUE_PRO_ACTIF absent : envoi désactivé", apercu: mail });

  const r = await envoyerEmail({ to: [email], subject: mail.subject, html: mail.html });
  return json(r.ok ? 200 : 502, r);
});
