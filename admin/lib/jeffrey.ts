/**
 * Branchement à Jeffrey CRM -- outils communs des routes admin/app/api/jeffrey/*.
 *
 * Le contrat (format des échanges) vit dans le dépôt jeffrey-CRM,
 * docs/claude/CONTRAT-SYNC.md : il n'est pas recopié ici.
 *
 * Aucun secret ici et aucune variable à poser sur Vercel : la route transmet
 * la clé reçue de Jeffrey (en-tête Authorization) à la base, qui la compare à
 * son empreinte (table jeffrey_cle, sql/2026-12-03-jeffrey-export.sql).
 * Flowin Event ne connaît jamais la clé elle-même. L'appel à la base se fait
 * avec la clé publique du projet : sans la bonne clé de Jeffrey, elle ne
 * renvoie rien.
 */

import { NextRequest, NextResponse } from 'next/server'

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://ywcqtupgoxfzkddqkztk.supabase.co'
const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_ANON ?? 'sb_publishable_yQcGyoh4UdlUCwA96RKSwg_3jMJVVb1'

export function reponseJeffrey(corps: unknown, status = 200): NextResponse {
  return NextResponse.json(corps, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Clé envoyée par le bot de Jeffrey (« Authorization: Bearer <clé> »), ou null si l'en-tête manque. */
export function cleJeffrey(req: NextRequest): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec((req.headers.get('authorization') || '').trim())
  return m ? m[1] : null
}

/** Refus renvoyé par la base : 503 tant que l'empreinte n'est pas posée, 401 sinon. */
export function refusBaseJeffrey(erreur: unknown): NextResponse {
  if (erreur === 'non_configure') return reponseJeffrey({ erreur: 'branchement Jeffrey pas encore configuré' }, 503)
  return reponseJeffrey({ erreur: 'non autorisé' }, 401)
}

/** Appelle une fonction SQL à clé (jeffrey_export_cle, jeffrey_accuser_cle) avec la clé publique du projet. */
export async function rpcJeffrey<T>(fonction: string, params: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/${fonction}`, {
    method: 'POST',
    headers: { apikey: CLE_PUBLIQUE, Authorization: `Bearer ${CLE_PUBLIQUE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    cache: 'no-store',
  })
  if (!r.ok) throw new Error(`base ${r.status}`)
  return (await r.json()) as T
}

/** Date ISO acceptée pour « depuis » : AAAA-MM-JJ, ou avec l'heure (fuseau Z ou +hh:mm conseillé). */
export function dateIsoValide(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(v)) return false
  // Date.parse ne lit que les millisecondes : on tronque la fraction avant de vérifier que la date existe.
  return !Number.isNaN(Date.parse(v.replace(/(\.\d{3})\d+/, '$1')))
}
