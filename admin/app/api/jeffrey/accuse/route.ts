import { NextRequest } from 'next/server'
import { cleJeffrey, refusBaseJeffrey, reponseJeffrey, rpcJeffrey } from '@/lib/jeffrey'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Accusé de Jeffrey CRM : les numéros qu'il a attribués à nos factures.
 *
 *   POST /api/jeffrey/accuse
 *   En-tête : Authorization: Bearer <clé de Jeffrey>
 *   Corps   : { "contrat": 1, "accuses": [ { type, id_externe, numero_jeffrey, contact_jeffrey } ] }
 *
 * Les numéros sont rangés dans la table jeffrey_accuses (une facture émise
 * n'est jamais modifiée). Rejouer le même accusé ne change rien.
 * 503 empreinte pas encore posée, 401 clé absente ou fausse, 400 corps invalide, 502 base en erreur.
 */
export async function POST(req: NextRequest) {
  const cle = cleJeffrey(req)
  if (!cle) return reponseJeffrey({ erreur: 'non autorisé' }, 401)

  let corps: any = null
  try {
    corps = await req.json()
  } catch {
    return reponseJeffrey({ erreur: 'json invalide' }, 400)
  }
  const accuses = corps && corps.accuses
  if (!Array.isArray(accuses)) return reponseJeffrey({ erreur: 'accuses : un tableau est attendu' }, 400)
  if (accuses.length > 500) return reponseJeffrey({ erreur: 'accuses : 500 au plus par appel' }, 400)

  try {
    const res = await rpcJeffrey<any>('jeffrey_accuser_cle', { p_cle: cle, p_accuses: accuses })
    if (!res || res.ok === false) return refusBaseJeffrey(res && res.erreur)
    return reponseJeffrey({ enregistres: Number(res.enregistres) || 0 })
  } catch (e: any) {
    console.error('[jeffrey] accuse', e?.message)
    return reponseJeffrey({ erreur: 'accusé non enregistré' }, 502)
  }
}
