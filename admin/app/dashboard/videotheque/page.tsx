'use client'

/**
 * VIDÉOTHÈQUE (Romain, 09/12) : « toutes les vidéos au même endroit, avec un bouton supprimer ».
 * Liste générée par `node scripts/videotheque.mjs` (lib/videotheque.json : durée, son, format, taille).
 * « Supprimer » met la vidéo à la corbeille (table videos_retirees, sql/2026-12-09-videotheque.sql) ;
 * tant que la table n'existe pas, la corbeille est gardée dans ce navigateur. Le fichier reste en ligne
 * jusqu'à son retrait du dépôt : la corbeille sert de liste de suppression.
 */
import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/dashboard/DashboardUI'
import { supabase } from '@/lib/supabase'
import VIDEOS from '@/lib/videotheque.json'

type Video = { vignette?: string; doublonDe?: string; chemin: string; dossier: string; nom: string; taille: number; duree: number | null; son: boolean; largeur: number | null; hauteur: number | null }
/* Romain (09/12) : la vidéothèque ne contient que les vidéos de présentation Flowin, en deux parties.
   Les vidéos Nuits du Sud (dossiers nds/) appartiennent au compte événementiel de Vence et à chaque pro
   (une par QR de station) : elles n'apparaissent pas ici. */
const SUPER_EVENT = /super-event|\/se-|l4-|l5se|\/f[345]-|organisateur|sponsors/
type Partie = 'animation' | 'superEvent'
const partieDe = (v: Video): Partie => SUPER_EVENT.test(v.chemin) ? 'superEvent' : 'animation'
/** Ordre des versions, la plus récente d'abord (v10, v9, animations des cartes outils, v8 … v4, premiers films). */
const rangVersion = (d: string) => { const m = d.match(/^videos\/v(\d+)$/); return m ? Number(m[1]) : d === 'animations' ? 9.5 : 3 }
const nomVersion = (d: string) => { const m = d.match(/^videos\/v(\d+)$/); return m ? `Version ${m[1]}` : d === 'animations' ? 'Animations des cartes outils' : 'Premiers films' }
const LISTE = (VIDEOS as Video[]).filter(v => !v.dossier.startsWith('nds'))
const CLE_LOCALE = 'flowin_videos_retirees'

const mo = (o: number) => (o / 1048576).toFixed(1).replace('.', ',') + ' Mo'
/* « 45 s » et non « 0:45 » (lu « 0 minute » : Romain, 09/12). */
const mmss = (s: number | null) => s == null ? '—' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`
const nomDossier = (d: string) => d === 'animations' ? 'Animations (cartes outils)' : d.replace(/^nds\/kit-digital\//, 'Kit NDS · ').replace(/^videos\//, 'Vidéos ').replace(/^videos$/, 'Films de présentation')

function lireLocal(): string[] { try { return JSON.parse(localStorage.getItem(CLE_LOCALE) || '[]') } catch { return [] } }
function ecrireLocal(l: string[]) { try { localStorage.setItem(CLE_LOCALE, JSON.stringify(l)) } catch { /* stockage indisponible */ } }

export default function Page() {
  const [retirees, setRetirees] = useState<Set<string>>(new Set())
  const [enBase, setEnBase] = useState<boolean | null>(null)
  const [dossier, setDossier] = useState<string>('')
  const [vue, setVue] = useState<'liste' | 'corbeille'>('liste')
  const [sonSeul, setSonSeul] = useState(false)


  useEffect(() => {
    supabase.from('videos_retirees').select('chemin').then(r => {
      if (r.error) { setEnBase(false); setRetirees(new Set(lireLocal())); return }
      setEnBase(true)
      setRetirees(new Set([...(r.data ?? []).map(x => (x as { chemin: string }).chemin), ...lireLocal()]))
    })
  }, [])

  async function basculer(chemin: string, retirer: boolean) {
    const n = new Set(retirees)
    if (retirer) n.add(chemin); else n.delete(chemin)
    setRetirees(n)
    ecrireLocal(Array.from(n))
    if (enBase) {
      const r = retirer
        ? await supabase.from('videos_retirees').upsert({ chemin }, { onConflict: 'chemin' })
        : await supabase.from('videos_retirees').delete().eq('chemin', chemin)
      if (r.error) setEnBase(false)
    }
  }

  /** Corbeille en lot (tri rapide) : doublons, anciennes versions, dossier entier. */
  async function retirerPlusieurs(chemins: string[]) {
    const n = new Set(retirees); chemins.forEach(c => n.add(c))
    setRetirees(n); ecrireLocal(Array.from(n))
    if (enBase && chemins.length) {
      const r = await supabase.from('videos_retirees').upsert(chemins.map(chemin => ({ chemin })), { onConflict: 'chemin' })
      if (r.error) setEnBase(false)
    }
  }
  const ANCIENNES = /^videos\/v[4-8]$/
  const nbDoublons = LISTE.filter(v => v.doublonDe && !retirees.has(v.chemin)).length
  const nbAnciennes = LISTE.filter(v => ANCIENNES.test(v.dossier) && !retirees.has(v.chemin)).length

  const [partie, setPartie] = useState<Partie>('animation')
  const visibles = LISTE.filter(v => (vue === 'corbeille') === retirees.has(v.chemin))
    .filter(v => vue === 'corbeille' || partieDe(v) === partie)
    .filter(v => !dossier || v.dossier === dossier)
    .filter(v => !sonSeul || v.son)
    .sort((a, b) => rangVersion(b.dossier) - rangVersion(a.dossier) || a.nom.localeCompare(b.nom))
  const versions = Array.from(new Set(visibles.map(v => v.dossier)))
  const nbPartie = (p: Partie) => LISTE.filter(v => partieDe(v) === p && !retirees.has(v.chemin)).length
  const nbCorbeille = LISTE.filter(v => retirees.has(v.chemin)).length

  const puce = (actif: boolean): React.CSSProperties => ({ border: '1px solid var(--sa-border)', background: actif ? '#3B5CC4' : '#fff', color: actif ? '#fff' : 'var(--sa-text)', borderRadius: 99, padding: '8px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', minHeight: 40, whiteSpace: 'nowrap' })

  return (
    <div className="sa-content">
      <div className="sa-page">
        <PageHeader
          title="Vidéothèque"
          subtitle={`Présentation Flowin : ${LISTE.length - nbCorbeille} vidéos · ${nbCorbeille} à la corbeille · les vidéos Nuits du Sud sont dans le compte de Vence et des pros`}
        />
        <div style={{ padding: '14px 16px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={puce(vue === 'liste')} onClick={() => setVue('liste')}>Vidéos</button>
          <button style={puce(vue === 'corbeille')} onClick={() => setVue('corbeille')}>Corbeille ({nbCorbeille})</button>
          <button style={puce(sonSeul)} onClick={() => setSonSeul(s => !s)}>Avec son seulement</button>
        </div>
        <div style={{ padding: '10px 16px', display: 'flex', gap: 8, overflowX: 'auto' }}>
          <button style={puce(partie === 'animation')} onClick={() => { setPartie('animation'); setDossier(''); setVue('liste') }}>Flowin Animation ({nbPartie('animation')})</button>
          <button style={puce(partie === 'superEvent')} onClick={() => { setPartie('superEvent'); setDossier(''); setVue('liste') }}>Flowin Super Event ({nbPartie('superEvent')})</button>
        </div>
        {vue === 'liste' && (
          <div style={{ padding: '0 16px 10px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {nbDoublons > 0 && <button className="sa-btn sm" style={{ minHeight: 44 }} onClick={() => retirerPlusieurs(LISTE.filter(v => v.doublonDe).map(v => v.chemin))}>Corbeille : les {nbDoublons} doublons</button>}
            {nbAnciennes > 0 && <button className="sa-btn sm" style={{ minHeight: 44 }} onClick={() => retirerPlusieurs(LISTE.filter(v => ANCIENNES.test(v.dossier)).map(v => v.chemin))}>Corbeille : anciennes versions v4 à v8 ({nbAnciennes})</button>}
            {dossier && <button className="sa-btn sm" style={{ minHeight: 44 }} onClick={() => retirerPlusieurs(visibles.map(v => v.chemin))}>Corbeille : toute cette version ({visibles.length})</button>}
          </div>
        )}
        {enBase === false && (
          <div style={{ margin: '0 16px 10px', background: '#FEF3C7', color: '#7A4B00', borderRadius: 10, padding: '10px 12px', fontSize: 13, fontWeight: 600 }}>
            Corbeille gardée dans ce navigateur seulement (table de la base pas encore installée).
          </div>
        )}
        {visibles.length === 0 && <div style={{ padding: 24, color: 'var(--sa-muted)', fontSize: 14 }}>{vue === 'corbeille' ? 'Corbeille vide.' : 'Aucune vidéo.'}</div>}
        {versions.map(ver => (
        <section key={ver} style={{ padding: '0 16px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', margin: '6px 0 8px' }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: 'var(--sa-text)' }}>{nomVersion(ver)} <span style={{ color: 'var(--sa-muted)', fontWeight: 700 }}>· {visibles.filter(v => v.dossier === ver).length}</span></h3>
            {vue === 'liste' && <button className="sa-btn sm" style={{ minHeight: 44 }} onClick={() => retirerPlusieurs(visibles.filter(v => v.dossier === ver).map(v => v.chemin))}>Tout à la corbeille</button>}
          </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {visibles.filter(v => v.dossier === ver).map(v => (
            <div key={v.chemin} style={{ border: '1px solid var(--sa-border)', borderRadius: 12, overflow: 'hidden', background: '#fff', display: 'flex', flexDirection: 'column' }}>
              <video src={v.chemin} poster={v.vignette} controls preload="none" playsInline
                style={{ width: '100%', aspectRatio: v.largeur && v.hauteur ? `${v.largeur} / ${v.hauteur}` : '16 / 9', maxHeight: 240, background: '#0B1220', objectFit: 'contain' }} />
              <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--sa-text)', wordBreak: 'break-word' }}>{v.nom.replace(/\.mp4$/i, '')}</div>
                <div style={{ fontSize: 12.5, color: 'var(--sa-muted)' }}>{nomDossier(v.dossier)}</div>
                {v.doublonDe && <div style={{ fontSize: 12.5, fontWeight: 800, color: '#B54708', background: '#FEF3C7', borderRadius: 8, padding: '4px 8px' }}>Doublon exact de {v.doublonDe.split('/').pop()}</div>}
                <div style={{ fontSize: 12.5, color: 'var(--sa-muted)' }}>
                  {mmss(v.duree)} · {v.son ? 'avec son' : 'muette'} · {v.largeur && v.hauteur ? (v.hauteur > v.largeur ? 'vertical' : 'paysage') : '—'} · {mo(v.taille)}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                  <a href={v.chemin} target="_blank" rel="noopener noreferrer" className="sa-btn sm" style={{ flex: 1, justifyContent: 'center', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>Ouvrir</a>
                  {vue === 'liste' ? (
                    <button className="sa-btn sm" style={{ flex: 1, minHeight: 44, color: '#B42318', borderColor: '#F3C1BC' }} onClick={() => basculer(v.chemin, true)}>Supprimer</button>
                  ) : (
                    <button className="sa-btn sm primary" style={{ flex: 1, minHeight: 44 }} onClick={() => basculer(v.chemin, false)}>Restaurer</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        </section>
        ))}
      </div>
    </div>
  )
}
