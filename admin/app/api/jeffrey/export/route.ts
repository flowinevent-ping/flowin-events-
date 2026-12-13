import { NextRequest } from 'next/server'
import { cleJeffrey, dateIsoValide, refusBaseJeffrey, reponseJeffrey, rpcJeffrey } from '@/lib/jeffrey'
import { pageDocuments } from '@/lib/jeffreyV2'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Export pour Jeffrey CRM : les factures définitives de Flowin Event, et (contrat 2) la sauvegarde :
 * bons de commande / contrats signés avec leur fichier PDF, puis les fiches comptes.
 *
 *   GET /api/jeffrey/export?depuis=<date ISO>&limite=<1 à 500>[&ressource=comptes]
 *   En-tête : Authorization: Bearer <clé de Jeffrey>
 *
 * Appelée chaque soir par le bot de Jeffrey. Lecture seule : tout le travail
 * est fait par la fonction SQL jeffrey_export_cle (sql/2026-12-03-jeffrey-export.sql),
 * qui vérifie la clé contre son empreinte. Format : contrat du dépôt jeffrey-CRM.
 * 503 empreinte pas encore posée, 401 clé absente ou fausse, 400 paramètre invalide (ou comptes pas encore installés), 502 base en erreur.
 */
export async function GET(req: NextRequest) {
  const cle = cleJeffrey(req)
  if (!cle) return reponseJeffrey({ erreur: 'non autorisé' }, 401)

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
    if (sp.get('ressource') === 'comptes') {
      const comptes = await rpcJeffrey<any>('jeffrey_comptes_cle', { p_cle: cle, p_depuis: depuisBrut || null, p_limite: limite })
      if (!comptes || comptes.ok === false) return refusBaseJeffrey(comptes && comptes.erreur)
      return reponseJeffrey(comptes)
    }
    const { refus, page } = await pageDocuments(cle, depuisBrut || null, limite)
    if (!page) return refusBaseJeffrey(refus)
    return reponseJeffrey(page)
  } catch (e: any) {
    if (sp.get('ressource') === 'comptes' && /base 404/.test(String(e?.message))) {
      return reponseJeffrey({ erreur: 'sauvegarde des comptes pas encore installée (SQL du 13/12)' }, 400)
    }
    console.error('[jeffrey] export', e?.message)
    return reponseJeffrey({ erreur: 'export indisponible' }, 502)
  }
}
