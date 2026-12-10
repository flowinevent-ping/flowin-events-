'use client'

/**
 * « Installe Flowin sur ton téléphone » — espace pro (10/12/2026).
 *
 * Même logique que le joueur (lib/pwaInstall.ts) avec des clés locales SÉPARÉES
 * (CLES_PRO) : montré une fois sur téléphone, plus jamais après « C'est déjà fait »,
 * silence de 14 j, puis 60 j, puis 1 an après « Plus tard ». Jamais dans l'application
 * installée (mode standalone), jamais sur ordinateur. ?demo=1 : toujours montré
 * (écran à montrer), sauf dans l'application installée. Aucun appel réseau.
 */
import { useEffect, useState } from 'react'
import { CHARTE_PRO as C } from '@/lib/charte'
import { estDemo } from '@/lib/demo'
import {
  CLES_PRO, detecterPlateforme, estModeApplication, proposerInstallation, marquerInstallee,
  refuserProposition, ecouterInstallation, installationNativeDisponible, lancerInstallationNative,
} from '@/lib/pwaInstall'

const ETAPES: Record<'ios' | 'android', string[]> = {
  ios: ['Dans Safari, touche le bouton Partager', 'Choisis « Sur l’écran d’accueil »'],
  android: ['Dans Chrome, touche le menu ⋮ en haut à droite', 'Choisis « Installer l’application »'],
}

export default function ProInstallation() {
  const [voir, setVoir] = useState(false)
  const [os, setOs] = useState<'ios' | 'android'>('ios')
  const [natif, setNatif] = useState(false)

  useEffect(() => {
    const demo = estDemo() && !estModeApplication()
    const p = detecterPlateforme(navigator.userAgent || '', navigator.maxTouchPoints || 0)
    if (p === 'android') setOs('android')
    const maj = () => {
      setVoir(proposerInstallation({ apercu: demo, cles: CLES_PRO }))
      setNatif(!demo && installationNativeDisponible())
    }
    maj()
    return demo ? undefined : ecouterInstallation(maj)
  }, [])

  if (!voir) return null
  const fermer = () => setVoir(false)
  const onglet = (k: 'ios' | 'android', libelle: string) => (
    <button type="button" onClick={() => setOs(k)} aria-pressed={os === k} style={{
      flex: 1, minHeight: 40, border: 0, borderRadius: 999, cursor: 'pointer', fontWeight: 800, fontSize: 14,
      background: os === k ? '#fff' : 'transparent', color: os === k ? C.encre : C.attenue,
      boxShadow: os === k ? '0 1px 4px rgba(27,58,92,.14)' : 'none',
    }}>{libelle}</button>
  )

  return (
    <div data-pro-installation style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={() => { refuserProposition(Date.now(), CLES_PRO); fermer() }} style={{ position: 'absolute', inset: 0, background: 'rgba(27,58,92,.38)' }} />
      <div role="dialog" aria-modal="true" aria-labelledby="pro-install-titre" style={{
        position: 'relative', width: '100%', maxWidth: 480, background: '#fff', borderRadius: '22px 22px 0 0',
        padding: '10px 20px calc(18px + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box',
        boxShadow: '0 -10px 36px rgba(27,58,92,.18)', color: C.texte,
      }}>
        <div style={{ width: 42, height: 5, borderRadius: 9, background: C.bordure, margin: '0 auto 14px' }} />
        <h2 id="pro-install-titre" style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.2, margin: 0 }}>Installe Flowin sur ton téléphone</h2>
        <p style={{ fontSize: 14, color: C.attenue, margin: '6px 0 14px', lineHeight: 1.4 }}>Plus rapide qu&apos;une appli, et ça ne prend pas de place.</p>
        <div style={{ display: 'flex', gap: 4, background: C.fond, borderRadius: 999, padding: 4 }}>
          {onglet('ios', 'iPhone')}{onglet('android', 'Android')}
        </div>
        <ol style={{ listStyle: 'none', padding: 0, margin: '14px 0 0', display: 'grid', gap: 10 }}>
          {ETAPES[os].map((e, i) => (
            <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 15, fontWeight: 700 }}>
              <span style={{ width: 30, height: 30, borderRadius: 999, background: C.violetClair, color: C.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', fontWeight: 800 }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{e}</span>
            </li>
          ))}
        </ol>
        {natif && os === 'android' && (
          <button type="button" onClick={() => { lancerInstallationNative(CLES_PRO).then(r => { if (r === 'accepted') fermer() }) }}
            style={{ width: '100%', minHeight: 48, marginTop: 16, border: 0, borderRadius: 999, background: C.degrade, color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Installer maintenant</button>
        )}
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button type="button" onClick={() => { refuserProposition(Date.now(), CLES_PRO); fermer() }}
            style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1.5px solid ${C.bordure}`, background: '#fff', color: C.texte, fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>Plus tard</button>
          <button type="button" onClick={() => { marquerInstallee(CLES_PRO); fermer() }}
            style={{ flex: 1, minHeight: 48, borderRadius: 999, border: 0, background: C.degrade, color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>C&apos;est déjà fait</button>
        </div>
      </div>
    </div>
  )
}
