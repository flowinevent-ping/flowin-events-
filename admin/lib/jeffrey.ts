/**
 * Branchement à Jeffrey CRM -- garde commune des routes admin/app/api/jeffrey/*.
 *
 * Le contrat (format des échanges) vit dans le dépôt jeffrey-CRM,
 * docs/claude/CONTRAT-SYNC.md : il n'est pas recopié ici.
 *
 * Aucun secret ici : JEFFREY_SYNC_SECRET est lu dans process.env (Vercel),
 * jamais envoyé au navigateur.
 */

import { createHash, timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

/** Un secret plus court n'est pas accepté : la route répond alors comme si elle n'était pas configurée. */
const LONGUEUR_MINI_SECRET = 24

export function reponseJeffrey(corps: unknown, status = 200): NextResponse {
  return NextResponse.json(corps, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Vérifie l'en-tête « Authorization: Bearer <secret> ».
 * Renvoie null si l'appel est autorisé, sinon la réponse à renvoyer telle quelle :
 * 503 si la variable manque, 401 si le secret est faux.
 */
export function refusJeffrey(req: NextRequest): NextResponse | null {
  const secret = (process.env.JEFFREY_SYNC_SECRET || '').trim()
  if (secret.length < LONGUEUR_MINI_SECRET) {
    return reponseJeffrey({ erreur: 'branchement Jeffrey non configuré' }, 503)
  }
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') || '')
  const recu = m ? m[1].trim() : ''
  // Comparaison en temps constant sur des empreintes (timingSafeEqual exige deux tampons de même longueur).
  const a = createHash('sha256').update(recu, 'utf8').digest()
  const b = createHash('sha256').update(secret, 'utf8').digest()
  if (!recu || !timingSafeEqual(a, b)) {
    return reponseJeffrey({ erreur: 'non autorisé' }, 401)
  }
  return null
}

/** Date ISO acceptée pour « depuis » : AAAA-MM-JJ, ou avec l'heure (fuseau Z ou +hh:mm conseillé). */
export function dateIsoValide(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(v)) return false
  // Date.parse ne lit que les millisecondes : on tronque la fraction avant de vérifier que la date existe.
  return !Number.isNaN(Date.parse(v.replace(/(\.\d{3})\d+/, '$1')))
}
