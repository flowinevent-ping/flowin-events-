/**
 * Fichiers PDF pour la sauvegarde de Jeffrey CRM (contrat version 2, docs/claude/CONTRAT-SYNC.md du dépôt jeffrey-CRM).
 *
 * Aucune mise en page nouvelle : ce sont les MÊMES fonctions que le navigateur du client et que l'e-mail
 * (lib/documentsAnimation.ts, public/bon-commande-pdf.js). Seule différence : le PDF est rendu REPRODUCTIBLE
 * (date de création et identifiant de fichier figés sur la date du document), pour que l'export annonce la somme
 * SHA-256 d'un fichier que la route /api/jeffrey/piece refabrique à l'identique.
 */
import { createHash } from 'crypto'
import './flowinConfig'
import { pdfContrat, pdfFacture } from './documentsAnimation'

/* eslint-disable @typescript-eslint/no-var-requires */
const jspdfUmd = require('../public/nds/vendor/jspdf.umd.min.js')
// Le modèle du bon de commande s'attache à « self » (navigateur). Côté serveur, « self » n'existe pas : on le
// prête le temps du chargement, comme le ferait un navigateur, pour qu'il se pose sur globalThis (là où
// documentsAnimation.pdfContrat le cherche), puis on le retire.
const g = globalThis as any
const avaitSelf = 'self' in g
if (!avaitSelf) g.self = g
const modeleBon = require('../public/bon-commande-pdf.js')
if (!avaitSelf) delete g.self
g.FlowinBonPDF = g.FlowinBonPDF || modeleBon
/* eslint-enable @typescript-eslint/no-var-requires */

const JsPDF: any = jspdfUmd.jsPDF || (jspdfUmd.default && jspdfUmd.default.jsPDF)

/** Constructeur jsPDF dont les PDF sont identiques d'un appel à l'autre. */
function jsPdfReproductible(quand: Date, graine: string) {
  const idFichier = createHash('md5').update(graine).digest('hex')
  return function J(options: unknown) {
    const doc = new JsPDF(options)
    doc.setCreationDate(quand)
    doc.setFileId(idFichier)
    return doc
  }
}

export function sha256(octets: Uint8Array): string {
  return createHash('sha256').update(octets).digest('hex')
}

export type PieceFabriquee = { nom: string; octets: Uint8Array }

/** Identifiant de fichier annoncé à Jeffrey : « contrat:AM-… » ou « facture:FL-AM-… ». */
export function idPiece(type: 'contrat' | 'facture', ref: string): string {
  return `${type}:${ref}`
}

/** Contrat = bon de commande signé, depuis la ligne commandes_animation. */
export function fabriquerContrat(ligne: any): PieceFabriquee {
  const quand = new Date(ligne.signature_horodatage || ligne.created_at)
  const J = jsPdfReproductible(quand, idPiece('contrat', ligne.id))
  return { nom: `contrat-flowin-${ligne.id}.pdf`, octets: new Uint8Array(pdfContrat(J, ligne)) }
}

/** Facture acquittée, depuis la ligne factures_animation. */
export function fabriquerFacture(ligne: any): PieceFabriquee {
  const quand = new Date(ligne.emise_le)
  const J = jsPdfReproductible(quand, idPiece('facture', ligne.numero))
  return { nom: `facture-${ligne.numero}.pdf`, octets: new Uint8Array(pdfFacture(J, ligne)) }
}

/** Fabrique le fichier d'une réponse de jeffrey_piece_cle. */
export function fabriquerDepuisLigne(reponse: { type: string; ligne: any }): PieceFabriquee {
  return reponse.type === 'contrat' ? fabriquerContrat(reponse.ligne) : fabriquerFacture(reponse.ligne)
}
