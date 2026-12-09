// Liste le materiel marketing de chaque pro (public/nds/kit-digital/<cle>) -> lib/kitsPro.json.
// Relancer apres ajout de fichiers : node scripts/kitsPro.mjs
import { readdirSync, writeFileSync, existsSync } from 'node:fs'
const BASE = 'public/nds/kit-digital'
const LIBELLES = [
  [/^video-.*\.mp4$|^nds-.*\.mp4$|^video-.*nds.*\.mp4$/, 'video', 'Vidéo'],
  [/-kit\.zip$|^kit-nds\.zip$/, 'zip', 'Tout le kit (zip)'],
  [/dossier-festival\.zip$/, 'zip', 'Dossier festival (zip)'],
  [/clips.*\.zip$/, 'zip', 'Clips écrans (zip)'],
  [/montage.*\.zip$/, 'zip', 'Montage écrans (zip)'],
  [/^nds_a3_[^.]*\.pdf$/, 'doc', 'Affiche A3'],
  [/^nds_a4_[^.]*-editable\.pptx$/, 'doc', 'A4 modifiable'],
  [/^nds_a4_[^.-]*(-[a-z]+)?\.pdf$/, 'doc', 'Affiche A4'],
  [/^nds_a5_.*\.pdf$/, 'doc', 'Flyer A5'],
  [/^affiche-partenaire_32x45_.*\.pdf$/, 'doc', 'Affiche 32x45'],
  [/^qr-station-.*\.png$/, 'qr', 'QR station de jeu'],
  [/^qr-reseaux-.*\.png$/, 'qr', 'QR réseaux sociaux'],
  [/^reseaux-texte.*\.md$/, 'texte', 'Texte réseaux'],
  [/^email-client\.md$/, 'texte', 'E-mail à vos clients'],
]
const NOMS_VIDEOS = {
  'nds-ecrans-9x16.mp4': 'Vidéo écrans', 'nds-fb-16x9.mp4': 'Vidéo Facebook', 'nds-insta-9x16.mp4': 'Vidéo Instagram',
  'nds-lancement-jeux-9x16.mp4': 'Lancement des jeux', 'nds-partenaire-16x9.mp4': 'Partenaires (paysage)', 'nds-partenaire-9x16.mp4': 'Partenaires (portrait)',
  'nds-spot-9x16.mp4': 'Spot', 'video-ecran-8-partenaires.mp4': 'Écran 8 partenaires', 'video-ecran-partenaires-maj.mp4': 'Écran partenaires (à jour)',
  'video-nds-9x16.mp4': 'Vidéo Nuits du Sud', 'video-reseaux-nds.mp4': 'Vidéo réseaux',
}
const sortie = {}
for (const cle of readdirSync(BASE)) {
  const dir = `${BASE}/${cle}`
  if (!existsSync(dir) || cle === 'svg' || cle.startsWith('brigade') || cle.endsWith('.html')) continue
  let fichiers; try { fichiers = readdirSync(dir) } catch { continue }
  const items = []
  for (const f of fichiers.sort()) {
    const r = LIBELLES.find(([re]) => re.test(f))
    if (!r) continue
    items.push({ type: r[1], libelle: NOMS_VIDEOS[f] || r[2], chemin: `/nds/kit-digital/${cle}/${f}` })
  }
  if (items.length) sortie[cle] = items
}
writeFileSync('lib/kitsPro.json', JSON.stringify(sortie, null, 1) + '\n')
console.log(Object.entries(sortie).map(([k, v]) => `${k}:${v.length}`).join(' '))
