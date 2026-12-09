import KITS from '@/lib/kitsPro.json'
import { CARD, H1, SUB, BTN2 } from '@/lib/proui'

/**
 * MON MATERIEL (Romain, 09/12/2026) : « dans chaque compte pro, il y a tout le materiel marketing, video et
 * commercial qui correspond ». Chaque pro voit SON kit Nuits du Sud (public/nds/kit-digital/<cle>) ; la Ville de
 * Vence et le compte Nuits du Sud voient le kit du festival. Liste generee par scripts/kitsPro.mjs.
 */
type Fichier = { type: string; libelle: string; chemin: string }
const KITS_PAR_CLE = KITS as Record<string, Fichier[]>
const CLE_PAR_PRO: Record<string, string> = { 'pro-nds-2026': 'nds', 'pro-vence': 'nds' }

export function cleKitPro(proId: string): string | null {
  const cle = CLE_PAR_PRO[proId] ?? proId.replace(/^pro-/, '')
  return KITS_PAR_CLE[cle] ? cle : null
}

export default function MonMateriel({ proId }: { proId: string }) {
  const cle = cleKitPro(proId)
  if (!cle) return null
  const fichiers = KITS_PAR_CLE[cle]
  const ordre = ['video', 'doc', 'qr', 'texte', 'zip']
  const tries = fichiers.slice().sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type))
  return (
    <div data-mon-materiel style={{ ...CARD }}>
      <h2 style={{ ...H1, fontSize: 19 }}>Mon matériel</h2>
      <div style={{ ...SUB, marginBottom: 12 }}>Nuits du Sud 2026 · vidéos, affiches, QR codes et textes</div>
      <div className="pro-rangee" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {tries.map(f => (
          <a key={f.chemin} href={f.chemin} target="_blank" rel="noopener noreferrer" download={f.type === 'zip' ? '' : undefined}
            style={{ ...BTN2, padding: '0 16px', fontSize: 13.5, textDecoration: 'none', flexShrink: 0, whiteSpace: 'nowrap', minHeight: 44 }}>
            {f.libelle}
          </a>
        ))}
      </div>
    </div>
  )
}
