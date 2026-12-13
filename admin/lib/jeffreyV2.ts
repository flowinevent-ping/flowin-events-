/**
 * Branchement à Jeffrey CRM, contrat version 2 (sauvegarde) : pages « documents » avec fichiers PDF.
 * Séparé de lib/jeffrey.ts pour que la route d'accusé n'embarque pas jsPDF.
 */

/* ── Contrat version 2 : sauvegarde (bons de commande, contrats signés, comptes, fichiers PDF) ─────────── */

import { rpcJeffrey } from './jeffrey'
import { fabriquerDepuisLigne, idPiece, sha256 } from './jeffreyPdf'

type DocExporte = { id_externe?: string; type?: string; _piece?: string; pieces?: unknown[]; modifie_le?: string; [k: string]: unknown }

/** Fichiers à annoncer pour un document : le contrat signé (repère « _piece ») et la facture d'animation acquittée. */
function idPieceDuDocument(doc: DocExporte): string | null {
  const id = String(doc.id_externe || '')
  if (doc._piece === 'contrat') return idPiece('contrat', id)
  if (doc.type === 'facture' && /^FL-AM-\d{4}-\d{5}$/.test(id)) return idPiece('facture', id)
  return null
}

/** Ajoute « pieces » (nom, type, SHA-256, adresse relative) aux documents qui ont un fichier, et retire le repère interne. */
export async function annoncerPieces(cle: string, docs: DocExporte[]): Promise<DocExporte[]> {
  for (const doc of docs) {
    const id = idPieceDuDocument(doc)
    delete doc._piece
    if (!id) continue
    try {
      const rep = await rpcJeffrey<any>('jeffrey_piece_cle', { p_cle: cle, p_id: id })
      if (!rep || rep.ok !== true) continue            // pas de fichier pour ce document : il part quand même
      const fichier = fabriquerDepuisLigne(rep)
      doc.pieces = [{ nom: fichier.nom, mime: 'application/pdf', sha256: sha256(fichier.octets), url: '/api/jeffrey/piece?id=' + encodeURIComponent(id) }]
    } catch (e: any) {
      console.error('[jeffrey] fichier', id, e?.message)  // le document part sans fichier ; il sera retenté au prochain passage
    }
  }
  return docs
}

/** Page « documents » du contrat 2 : factures (jeffrey_export_cle) + sauvegarde (jeffrey_sauvegarde_cle), avec les fichiers.
 *  Une base qui n'a pas encore la sauvegarde (SQL du 13/12 non appliqué) répond comme avant : contrat 1, factures seules. */
export async function pageDocuments(cle: string, depuis: string | null, limite: number): Promise<{ refus?: string; page?: any }> {
  const factures = await rpcJeffrey<any>('jeffrey_export_cle', { p_cle: cle, p_depuis: depuis, p_limite: limite })
  if (!factures || factures.ok === false) return { refus: factures && factures.erreur }
  let sauvegarde: any = null
  try {
    sauvegarde = await rpcJeffrey<any>('jeffrey_sauvegarde_cle', { p_cle: cle, p_depuis: depuis, p_limite: limite })
  } catch (e: any) {
    if (!/base 404/.test(String(e?.message))) throw e   // fonction absente = pas encore installée ; toute autre panne remonte
  }
  if (!sauvegarde) return { page: factures }
  if (sauvegarde.ok === false) return { refus: sauvegarde.erreur }

  const docs: DocExporte[] = [...(factures.documents || []), ...(sauvegarde.documents || [])]
    .sort((a, b) => String(a.modifie_le).localeCompare(String(b.modifie_le)) || String(a.id_externe).localeCompare(String(b.id_externe)))
  // Chaque flux a sa propre page : on reprend à la plus proche des deux dates « suivant » (ce qui est renvoyé deux fois est sans effet).
  const suivants = [factures.suivant, sauvegarde.suivant].filter(Boolean).sort()
  await annoncerPieces(cle, docs)
  return { page: { contrat: 2, source: 'FLWE', genere_le: factures.genere_le, documents: docs, suivant: suivants[0] || null } }
}
