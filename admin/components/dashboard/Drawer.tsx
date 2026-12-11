'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useDashboard } from '@/contexts/DashboardContext'
import JoueurDrawer from './JoueurDrawer'
import EventDrawer from './EventDrawer'
import PartenaireDrawer from './PartenaireDrawer'
import ProDrawer from './ProDrawer'
import SuperEventDrawer from './SuperEventDrawer'
import { useFermetureOverlay } from '@/lib/useFermetureOverlay'

const LARGEUR_MIN = 420
const LARGEUR_DEFAUT = 980
const CLE_LARGEUR = 'sa-drawer-largeur'

/** Poignee de redimensionnement a gauche du drawer -- Romain (21/10), apres
 * un premier agrandissement fixe : « rend-moi la fenêtre modifiable en
 * dimension ». Largeur glissee a la souris/au doigt, bornee et memorisee
 * (localStorage) pour rester d un panneau a l autre et d une session a
 * l autre. Le drawer reste ancre a droite (CSS `right:0`), donc glisser son
 * bord GAUCHE vers la gauche agrandit : largeur = distance au bord droit
 * de l ecran. */
function usePoigneeRedimension() {
  const [largeur, setLargeur] = useState<number | null>(null)
  const actif = useRef(false)

  useEffect(() => {
    try {
      const v = parseInt(localStorage.getItem(CLE_LARGEUR) ?? '', 10)
      setLargeur(Number.isFinite(v) && v > 0 ? v : LARGEUR_DEFAUT)
    } catch { setLargeur(LARGEUR_DEFAUT) }
  }, [])

  useEffect(() => {
    function bouger(clientX: number) {
      const max = Math.round(window.innerWidth * 0.96)
      const v = Math.min(max, Math.max(LARGEUR_MIN, Math.round(window.innerWidth - clientX)))
      setLargeur(v)
    }
    function onMove(e: PointerEvent) { if (actif.current) bouger(e.clientX) }
    function onUp() {
      if (!actif.current) return
      actif.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setLargeur(v => { try { if (v) localStorage.setItem(CLE_LARGEUR, String(v)) } catch { /* rien */ } return v })
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp) }
  }, [])

  function demarrer(e: React.PointerEvent) {
    e.preventDefault()
    actif.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  return { largeur: largeur ?? LARGEUR_DEFAUT, demarrer }
}

export default function Drawer() {
  const { drawer, closeDrawer, drawerCanGoBack, goBackDrawer } = useDashboard()
  const { largeur, demarrer } = usePoigneeRedimension()
  /* Echap + Retour ferment le tiroir ; defilement de la page bloque derriere. */
  useFermetureOverlay(drawer.open, closeDrawer, true)
  /* Changement de page par le menu : la fiche ouverte restait par-dessus et cachait la nouvelle
     page (Romain, 08/12 : « les boutons ne fonctionnent pas, rien ne s'affiche »). */
  const chemin = usePathname()
  const cheminPrecedent = useRef(chemin)
  useEffect(() => {
    if (cheminPrecedent.current !== chemin) { cheminPrecedent.current = chemin; if (drawer.open) closeDrawer() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chemin])

  if (!drawer.open) return null

  const entity = (() => {
    switch (drawer.type) {
      case 'joueur':      return <JoueurDrawer />
      case 'event':       return <EventDrawer />
      case 'partenaire':  return <PartenaireDrawer />
      case 'pro':         return <ProDrawer />
      case 'superevent':  return <SuperEventDrawer />
      default:            return null
    }
  })()

  return (
    <>
      <div className="sa-drawer-bd" onClick={closeDrawer} />
      <div className="sa-drawer wide" style={{ width: `min(${largeur}px, 96vw)` }}>
        <div className="sa-drawer-resize" onPointerDown={demarrer} title="Glisser pour redimensionner" />
        {/* Lisibilité sur téléphone, pour toutes les fiches : onglets en carrousel aimanté, 44 px, 14 px. */}
        <style dangerouslySetInnerHTML={{ __html: `
.sa-drawer .sa-drawer-tabs,.sa-drawer .sa-sous-onglets{scroll-snap-type:x proximity;scrollbar-width:none}
.sa-drawer .sa-drawer-tabs::-webkit-scrollbar,.sa-drawer .sa-sous-onglets::-webkit-scrollbar{display:none}
.sa-drawer .sa-drawer-tab,.sa-drawer .sa-sous-onglet{scroll-snap-align:start;flex:0 0 auto}
@media (max-width:900px){
  .sa-drawer .sa-drawer-tabs{padding:0 10px;scroll-padding:0 10px}
  .sa-drawer .sa-drawer-tab{min-height:44px;font-size:14px;padding:10px 12px}
  .sa-drawer .sa-sous-onglets{scroll-padding:0 10px}
  .sa-drawer .sa-sous-onglet{min-height:44px;font-size:14px;padding:5px 14px}
  .sa-drawer .sa-sous-onglets-lbl,.sa-drawer .sa-fil-drawer{display:none}
  .sa-drawer .sa-drawer-body{padding:14px 12px;font-size:14px}
  .sa-drawer .sa-drawer-close{width:44px;height:44px;font-size:22px}
  .sa-drawer .sa-ligne{min-height:44px}
  .sa-drawer .sa-ligne .n,.sa-drawer .sa-field-value{font-size:14px}
  .sa-drawer .sa-ligne .d,.sa-drawer .sa-ligne .r,.sa-drawer .sa-kpi-lbl,.sa-drawer .sa-field-label,.sa-drawer .sa-sous-onglet-vide .d,.sa-drawer .sa-tab-badge,.sa-drawer .sa-sous-onglet-n,.sa-drawer .sa-chip,.sa-drawer .sa-section-h,.sa-drawer .sa-drawer-sub,.sa-drawer .sa-muted{font-size:13px}
  .sa-drawer .sa-section-h{letter-spacing:.04em}
  .sa-drawer .sa-ligne .r{white-space:normal}
  .sa-drawer .sa-field-row{flex-direction:column;gap:2px}
  .sa-drawer .sa-field-label{width:auto;text-transform:none;letter-spacing:0}
  .sa-drawer .sa-btn,.sa-drawer .sa-drawer-body button,.sa-drawer .sa-drawer-body select,.sa-drawer .sa-drawer-body input:not([type=checkbox]):not([type=radio]){min-height:44px;font-size:14px}
}
` }} />
        {/* 11/12 (Romain) : « ← Retour » toujours visible en haut à gauche ; fiche précédente, sinon la page. */}
        {(
          <button
            type="button"
            data-retour-fiche
            onClick={drawerCanGoBack ? goBackDrawer : closeDrawer}
            /* 11/12 : le bouton flottait sur le titre de la fiche (capture de Romain). Il a maintenant sa propre ligne. */
            style={{ alignSelf: 'flex-start', flex: 'none', margin: '10px 14px 0', minHeight: 44, background: 'var(--sa-card)', border: '1px solid var(--sa-border)', borderRadius: 8, padding: '6px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: 'var(--sa-text)', fontFamily: 'inherit' }}
          >
            ← Retour
          </button>
        )}
        {entity}
      </div>
    </>
  )
}
