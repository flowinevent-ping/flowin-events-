import { NextRequest } from 'next/server'
import { rpc, supabaseServeurConfigure } from '@/lib/animationMagasin'
import { dateIsoValide, refusJeffrey, reponseJeffrey } from '@/lib/jeffrey'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Export pour Jeffrey CRM : les factures définitives de Flowin Event.
 *
 *   GET /api/jeffrey/export?depuis=<date ISO>&limite=<1 à 500>
 *   En-tête : Authorization: Bearer <JEFFREY_SYNC_SECRET>
 *
 * Appelée chaque soir par le bot de Jeffrey. Lecture seule : tout le travail
 * est fait par la fonction SQL jeffrey_export (sql/2026-12-03-jeffrey-export.sql),
 * appelée avec la clé de service. Format : contrat du dépôt jeffrey-CRM.
 * 503 variable absente, 401 mauvais secret, 400 paramètre invalide, 502 base en erreur.
 */
export async function GET(req: NextRequest) {
  const refus = refusJeffrey(req)
  if (refus) return refus
  if (!supabaseServeurConfigure()) return reponseJeffrey({ erreur: 'base non configurée' }, 503)

  const sp = req.nextUrl.searchParams
  const depuisBrut = (sp.get('depuis') || '').trim()
  if (depuisBrut && !dateIsoValide(depuisBrut)) {
    return reponseJeffrey({ erreur: 'depuis : date ISO attendue (ex. 2026-12-03T21:00:00Z)' }, 400)
  }
  const limiteBrut = (sp.get('limite') || '').trim()
  let limite = 200
  if (limiteBrut) {
    if (!/^\d{1,4}$/.test(limiteBrut) || Number(limiteBrut) < 1) {
      return reponseJeffrey({ erreur: 'limite : nombre entier de 1 à 500 attendu' }, 400)
    }
    limite = Math.min(Number(limiteBrut), 500)
  }

  try {
    const page = await rpc<unknown>('jeffrey_export', { p_depuis: depuisBrut || null, p_limite: limite })
    return reponseJeffrey(page)
  } catch (e: any) {
    console.error('[jeffrey] export', e?.message)
    return reponseJeffrey({ erreur: 'export indisponible' }, 502)
  }
}
