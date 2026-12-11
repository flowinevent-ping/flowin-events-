'use client'

/**
 * VIDÉOTHÈQUE (Romain, 09/12) : « toutes les vidéos au même endroit, avec un bouton supprimer ».
 * Liste générée par `node scripts/videotheque.mjs` (lib/videotheque.json : durée, son, format, taille).
 * « Supprimer » met la vidéo à la corbeille (table videos_retirees, sql/2026-12-09-videotheque.sql) ;
 * tant que la table n'existe pas, la corbeille est gardée dans ce navigateur. Le fichier reste en ligne
 * jusqu'à son retrait du dépôt : la corbeille sert de liste de suppression.
 *
 * Téléphone (11/12) : une vidéo par carte (vignette, nom, durée, « Lire »), lecteur en grand dans une
 * fenêtre plein écran, une version dépliée à la fois (la plus récente d'abord). Ordinateur inchangé.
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

/** Vrai sur téléphone (≤ 700 px) ; faux au premier rendu, puis mis à jour dans le navigateur. */
function useTelephone(): boolean {
  const [tel, setTel] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 700px)')
    const maj = () => setTel(mq.matches)
    maj()
    if (mq.addEventListener) mq.addEventListener('change', maj)
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', maj) }
  }, [])
  return tel
}

const Triangle = ({ taille = 18 }: { taille?: number }) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
)

function lireLocal(): string[] { try { return JSON.parse(localStorage.getItem(CLE_LOCALE) || '[]') } catch { return [] } }
function ecrireLocal(l: string[]) { try { localStorage.setItem(CLE_LOCALE, JSON.stringify(l)) } catch { /* stockage indisponible */ } }

export default function Page() {
  const [retirees, setRetirees] = useState<Set<string>>(new Set())
  const [enBase, setEnBase] = useState<boolean | null>(null)
  const [dossier, setDossier] = useState<string>('')
  const [vue, setVue] = useState<'liste' | 'corbeille'>('liste')
  const [sonSeul, setSonSeul] = useState(false)
  const telephone = useTelephone()
  /* Téléphone : version dépliée (null = la plus récente) et vidéo ouverte dans le lecteur. */
  const [versionOuverte, setVersionOuverte] = useState<string | null>(null)
  const [lue, setLue] = useState<Video | null>(null)
  useEffect(() => {
    if (!lue) return
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') setLue(null) }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [lue])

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

  const puce = (actif: boolean): React.CSSProperties => ({ border: '1px solid var(--sa-border)', background: actif ? '#3B5CC4' : '#fff', color: actif ? '#fff' : 'var(--sa-text)', borderRadius: 99, padding: '8px 14px', fontSize: 14, fontWeight: 700, cursor: 'pointer', minHeight: 44, whiteSpace: 'nowrap', fontFamily: 'inherit' })
  const meta = (v: Video) => `${mmss(v.duree)} · ${v.son ? 'avec son' : 'muette'} · ${v.largeur && v.hauteur ? (v.hauteur > v.largeur ? 'vertical' : 'paysage') : '—'} · ${mo(v.taille)}`
  const versionDepliee = versionOuverte && versions.indexOf(versionOuverte) >= 0 ? versionOuverte : versions[0]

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
        {telephone && versions.map(ver => {
          const duLot = visibles.filter(v => v.dossier === ver)
          const deplie = ver === versionDepliee
          return (
            <section key={ver} data-version={ver} style={{ padding: '0 12px 10px' }}>
              <button type="button" aria-expanded={deplie} onClick={() => setVersionOuverte(ver)}
                style={{ width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', padding: '8px 14px', border: '1px solid var(--sa-border)', borderRadius: 12, background: deplie ? '#EEF2FF' : '#fff', color: 'var(--sa-text)', fontFamily: 'inherit', fontSize: 16, fontWeight: 800, cursor: 'pointer', textAlign: 'left' }}>
                <span>{nomVersion(ver)} <span style={{ color: 'var(--sa-muted)', fontWeight: 700 }}>· {duLot.length}</span></span>
                <span aria-hidden style={{ color: '#3B5CC4', fontSize: 14, fontWeight: 800 }}>{deplie ? 'Ouvert' : 'Voir'}</span>
              </button>
              {deplie && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                  {duLot.map(v => (
                    <div key={v.chemin} data-carte-video style={{ border: '1px solid var(--sa-border)', borderRadius: 14, background: '#fff', padding: 10 }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                        <button type="button" aria-label={`Lire ${v.nom.replace(/\.mp4$/i, '')}`} onClick={() => setLue(v)}
                          style={{ position: 'relative', flex: 'none', width: 96, height: 128, border: 0, padding: 0, borderRadius: 10, overflow: 'hidden', background: '#0B1220', cursor: 'pointer' }}>
                          {v.vignette && <img src={v.vignette} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />}
                          <span aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,.92)', color: '#1B3A5C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Triangle taille={22} /></span>
                        </button>
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--sa-text)', overflowWrap: 'anywhere', lineHeight: 1.25 }}>{v.nom.replace(/\.mp4$/i, '')}</div>
                          <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>{nomDossier(v.dossier)}</div>
                          <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>{meta(v)}</div>
                          {v.doublonDe && <div style={{ fontSize: 13, fontWeight: 800, color: '#B54708', background: '#FEF3C7', borderRadius: 8, padding: '4px 8px', overflowWrap: 'anywhere' }}>Doublon exact de {v.doublonDe.split('/').pop()}</div>}
                          <button type="button" data-lire onClick={() => setLue(v)}
                            style={{ marginTop: 'auto', minHeight: 44, border: 0, borderRadius: 10, background: '#3B5CC4', color: '#fff', fontFamily: 'inherit', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                            <Triangle />Lire
                          </button>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                        <a href={v.chemin} target="_blank" rel="noopener noreferrer" className="sa-btn sm" style={{ flex: 1, justifyContent: 'center', minHeight: 44, display: 'inline-flex', alignItems: 'center', fontSize: 14 }}>Ouvrir</a>
                        {vue === 'liste' ? (
                          <button className="sa-btn sm" style={{ flex: 1, minHeight: 44, fontSize: 14, color: '#B42318', borderColor: '#F3C1BC', justifyContent: 'center' }} onClick={() => basculer(v.chemin, true)}>Supprimer</button>
                        ) : (
                          <button className="sa-btn sm primary" style={{ flex: 1, minHeight: 44, fontSize: 14, justifyContent: 'center' }} onClick={() => basculer(v.chemin, false)}>Restaurer</button>
                        )}
                      </div>
                    </div>
                  ))}
                  {vue === 'liste' && <button className="sa-btn sm" style={{ minHeight: 44, fontSize: 14, justifyContent: 'center' }} onClick={() => retirerPlusieurs(duLot.map(v => v.chemin))}>Tout à la corbeille ({duLot.length})</button>}
                </div>
              )}
            </section>
          )
        })}

        {/* Lecteur en grand : la vidéo occupe l'écran, commandes du téléphone, fermeture en haut à droite. */}
        {lue && (
          <div role="dialog" aria-modal="true" aria-label={lue.nom} data-lecteur onClick={() => setLue(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(11,18,32,.96)', display: 'flex', flexDirection: 'column', padding: '10px 10px 16px', boxSizing: 'border-box' }}>
            <div onClick={e => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fff', marginBottom: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{lue.nom.replace(/\.mp4$/i, '')}</div>
                <div style={{ fontSize: 13, opacity: .85 }}>{meta(lue)}</div>
              </div>
              <button type="button" aria-label="Fermer" data-lecteur-fermer onClick={() => setLue(null)}
                style={{ flex: 'none', width: 44, height: 44, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.18)', color: '#fff', fontSize: 24, lineHeight: 1, cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <video key={lue.chemin} src={lue.chemin} poster={lue.vignette} controls autoPlay playsInline onClick={e => e.stopPropagation()}
                style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', borderRadius: 12, background: '#000' }} />
            </div>
          </div>
        )}

        {!telephone && versions.map(ver => (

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
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--sa-text)', wordBreak: 'break-word' }}>{v.nom.replace(/\.mp4$/i, '')}</div>
                <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>{nomDossier(v.dossier)}</div>
                {v.doublonDe && <div style={{ fontSize: 13, fontWeight: 800, color: '#B54708', background: '#FEF3C7', borderRadius: 8, padding: '4px 8px' }}>Doublon exact de {v.doublonDe.split('/').pop()}</div>}
                <div style={{ fontSize: 13, color: 'var(--sa-muted)' }}>
                  {meta(v)}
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
