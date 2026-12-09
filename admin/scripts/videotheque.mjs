// Génère admin/lib/videotheque.json : toutes les vidéos publiées (admin/public/**/*.mp4) avec durée, son, format, taille.
// Usage (depuis admin/) : node scripts/videotheque.mjs   — nécessite ffprobe.
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
const racine = 'public'
const liste = []
function parcourir(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n); const s = statSync(p)
    if (s.isDirectory()) parcourir(p)
    else if (/\.mp4$/i.test(n)) {
      let duree = null, son = false, largeur = null, hauteur = null
      try {
        const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', p]).toString())
        duree = Math.round(Number(j.format?.duration ?? 0)) || null
        for (const st of j.streams ?? []) { if (st.codec_type === 'audio') son = true; if (st.codec_type === 'video') { largeur = st.width; hauteur = st.height } }
      } catch { /* fichier illisible : laissé sans métadonnées */ }
      const chemin = '/' + relative(racine, p).split('\\').join('/')
      const empreinte = createHash('md5').update(readFileSync(p)).digest('hex')
      liste.push({ empreinte, chemin, dossier: chemin.split('/').slice(1, -1).join('/') || '/', nom: n, taille: s.size, duree, son, largeur, hauteur})
    }
  }
}
parcourir(racine)
liste.sort((a, b) => a.dossier.localeCompare(b.dossier) || a.nom.localeCompare(b.nom))
/* Vignettes : une image par vidéo (admin/public/videotheque-vignettes), pour trier sans lancer les vidéos. */

for (const v of liste) {
  const nom = createHash('md5').update(v.chemin).digest('hex').slice(0, 12) + '.jpg'
  const sortie = 'public/videotheque-vignettes/' + nom
  try { statSync(sortie) } catch { try { execFileSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(1, Math.floor((v.duree || 4) * 0.35))), '-i', 'public' + v.chemin, '-frames:v', '1', '-vf', 'scale=240:-2', '-q:v', '6', sortie]) } catch { /* vignette absente */ } }
  v.vignette = '/videotheque-vignettes/' + nom
}
/* Doublons : même contenu exact qu'un fichier déjà listé (empreinte identique). */
const premier = {}
for (const v of liste) { if (premier[v.empreinte]) v.doublonDe = premier[v.empreinte]; else premier[v.empreinte] = v.chemin; delete v.empreinte }
writeFileSync('lib/videotheque.json', JSON.stringify(liste, null, 1) + '\n')
console.log(liste.length + ' vidéos')
