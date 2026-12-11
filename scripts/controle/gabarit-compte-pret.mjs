#!/usr/bin/env node
/* Contrôle : le bloc « GABARIT COMMUN » (e-mail « ton compte Flowin est prêt » + PDF) doit être identique dans
   admin/lib/compteParticipant.ts (aperçu) et supabase/functions/_shared/gabaritComptePret.ts (envoi).
   Usage : node scripts/controle/gabarit-compte-pret.mjs   (code de sortie 1 si les blocs diffèrent) */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const bloc = (chemin) => {
  const s = readFileSync(join(racine, chemin), 'utf8')
  const a = s.indexOf('/* ═══ GABARIT COMMUN : DÉBUT ═══'), b = s.indexOf('/* ═══ GABARIT COMMUN : FIN ═══ */')
  if (a < 0 || b < 0) { console.error('Bloc introuvable dans ' + chemin); process.exit(1) }
  return s.slice(a, b)
}
const x = bloc('admin/lib/compteParticipant.ts'), y = bloc('supabase/functions/_shared/gabaritComptePret.ts')
if (x !== y) { console.error('ÉCART : le gabarit de l\'aperçu et celui de l\'envoi diffèrent.'); process.exit(1) }
console.log('Gabarit identique dans les deux fichiers (' + x.length + ' caractères).')
