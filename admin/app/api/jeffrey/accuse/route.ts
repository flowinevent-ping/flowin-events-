import { NextRequest } from 'next/server'
import { rpc, supabaseServeurConfigure } from '@/lib/animationMagasin'
import { refusJeffrey, reponseJeffrey } from '@/lib/jeffrey'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Accusé de Jeffrey CRM : les numéros qu'il a attribués à nos factures.
 *
 *   POST /api/jeffrey/accuse
 *   En-tête : Authorization: Bearer <JEFFREY_SYNC_SECRET>
 *   Corps   : { "contrat": 1, "accuses": [ { type, id_externe, numero_jeffrey, contact_jeffrey } ] }
 *
 * Les numéros sont rangés dans la table jeffrey_accuses (une facture émise
 * n'est jamais modifiée). Rejouer le même accusé ne change rien.
 * 503 variable absente, 401 mauvais secret, 400 corps invalide, 502 base en erreur.
 */
export async function POST(req: NextRequest) {
  const refus = refusJeffrey(req)
  if (refus) return refus
  if (!supabaseServeurConfigure()) return reponseJeffrey({ erreur: 'base non configurée' }, 503)

  let corps: any = null
  try {
    corps = await req.json()
  } catch {
    return reponseJeffrey({ erreur: 'json invalide' }, 400)
  }
  const accuses = corps && corps.accuses
  if (!Array.isArray(accuses)) return reponseJeffrey({ erreur: 'accuses : un tableau est attendu' }, 400)
  if (accuses.length > 500) return reponseJeffrey({ erreur: 'accuses : 500 au plus par appel' }, 400)
  if (accuses.length === 0) return reponseJeffrey({ enregistres: 0 })

  try {
    const res = await rpc<{ enregistres: number }>('jeffrey_accuser', { p_accuses: accuses })
    return reponseJeffrey({ enregistres: Number(res && res.enregistres) || 0 })
  } catch (e: any) {
    console.error('[jeffrey] accuse', e?.message)
    return reponseJeffrey({ erreur: 'accusé non enregistré' }, 502)
  }
}
