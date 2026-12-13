import { NextRequest, NextResponse } from 'next/server'
import { cleJeffrey, refusBaseJeffrey, reponseJeffrey, rpcJeffrey } from '@/lib/jeffrey'
import { fabriquerDepuisLigne } from '@/lib/jeffreyPdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Fichier PDF d'un document, pour la sauvegarde de Jeffrey CRM (contrat 2).
 *
 *   GET /api/jeffrey/piece?id=contrat:AM-AAAAMMJJ-XXXXXXXX   (bon de commande signé)
 *   GET /api/jeffrey/piece?id=facture:FL-AM-AAAA-NNNNN       (facture acquittée)
 *   En-tête : Authorization: Bearer <clé de Jeffrey>
 *
 * Même mise en page que dans le navigateur du client et dans l'e-mail (lib/documentsAnimation.ts) ; le PDF est
 * reproductible : sa somme SHA-256 est celle annoncée par l'export. 503 empreinte pas encore posée, 401 clé
 * absente ou fausse, 400 identifiant invalide, 404 introuvable, 502 base en erreur.
 */
export async function GET(req: NextRequest) {
  const cle = cleJeffrey(req)
  if (!cle) return reponseJeffrey({ erreur: 'non autorisé' }, 401)
  const id = (req.nextUrl.searchParams.get('id') || '').trim()
  if (!/^(contrat:AM-\d{8}-[A-Z0-9]{8}|facture:FL-AM-\d{4}-\d{5})$/.test(id)) {
    return reponseJeffrey({ erreur: 'id : contrat:AM-… ou facture:FL-AM-… attendu' }, 400)
  }
  try {
    const rep = await rpcJeffrey<any>('jeffrey_piece_cle', { p_cle: cle, p_id: id })
    if (!rep || rep.ok === false) {
      if (rep && rep.erreur === 'introuvable') return reponseJeffrey({ erreur: 'introuvable' }, 404)
      if (rep && rep.erreur === 'type_inconnu') return reponseJeffrey({ erreur: 'id invalide' }, 400)
      return refusBaseJeffrey(rep && rep.erreur)
    }
    const fichier = fabriquerDepuisLigne(rep)
    return new NextResponse(fichier.octets as any, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fichier.nom}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e: any) {
    console.error('[jeffrey] fichier', e?.message)
    return reponseJeffrey({ erreur: 'fichier indisponible' }, 502)
  }
}
