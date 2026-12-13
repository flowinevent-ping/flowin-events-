'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useFermetureOverlay } from '@/lib/useFermetureOverlay'
import { supabase } from '@/lib/supabase'
import { lireFichePro } from '@/lib/proFiche'
import AccesBloque from './AccesBloque'
import ProInstallation from './ProInstallation'
import TablesMobiles from '@/components/dashboard/TablesMobiles'
import { lireDroitsPro, peutOuvrirNouvelle, DROITS_DEFAUT, type DroitsPro } from '@/lib/droitsPro'
import { CHARTE_PRO, POLICE_PRO, VARIABLES_CSS, VARIABLES_PRO_CSS } from '@/lib/charte'
import '@/styles/sa-kanban.css'
import { PAIEMENT_ACTIF } from '@/lib/reglement'

/**
 * Coquille brandee de l'espace Pro (identite Flowin Pro de la maquette validee).
 * Refonte 31/10 : barre laterale CLAIRE (plus de fond sombre), charte de la
 * landing (encre, bleu, papier) avec l accent violet commun — voir lib/charte.ts.
 * Vocabulaire de l interface pro : « animation », jamais « event / evenement »
 * (seul le nom de produit « super event » est garde). Utilisee par les ecrans /pro/*.
 * Les items non encore portes sont affiches en "bientot" (pas de 404).
 *
 * Ajout (28/07/2026) : responsive mobile. La sidebar fixe de 248px ecrasait le contenu
 * sur les ecrans etroits (aucun media query n existait -- constate sur capture d ecran
 * mobile reelle). En dessous de 860px, la sidebar devient un tiroir masque par defaut,
 * ouvert par un bouton hamburger dans la barre du haut. Aucun pattern mobile equivalent
 * trouve cote SA (dashboard.tsx, outil interne desktop-only) : construit ici pour Pro
 * specifiquement, memes couleurs/icones que la version desktop deja validee.
 *
 * Ajout (29/07/2026) : barre de navigation mobile en bas, demande explicite de Romain.
 * Remplace le hamburger comme point d'entree principal sur mobile (garde le meme tiroir
 * complet pour le reste du menu, ouvert desormais via le bouton "Plus" de la barre basse).
 * 4 raccourcis les plus utilises + "Plus" pour tout le reste -- jamais tout le menu en bas,
 * ecran trop etroit pour 10 items.
 */
interface NavItem { key: string; label: string; sous: string; icon: string; route: string }
/* P1 (16/09) : quatre entrees. Tout se lit par operation : une operation
   s ouvre sur sa fiche (/pro/operation), qui porte jeu, lots, diffusion,
   gagnants, trafic, CRM et contrat. */
const NAV: NavItem[] = [
  { key: 'operations', label: 'Mes animations', sous: 'Animations et super events', icon: 'calendar', route: '/pro' },
  /* 10/11/2026 : « Nouvelle animation » ouvre directement le configurateur ; rejoindre un super event a sa propre entrée. */
  /* 13/12/2026 : Offres flash, visibles dès l'accueil (barre basse et menu). */
  { key: 'flash', label: 'Offres flash', sous: 'Offre à durée limitée', icon: 'flash', route: '/pro/flash' },
  { key: 'nouvelle', label: 'Nouvelle animation', sous: 'Configurer mon jeu', icon: 'join', route: '/pro/nouvelle' },
  { key: 'rejoindre', label: 'Rejoindre un Super Event', sous: 'Opérations collectives', icon: 'star', route: '/pro/rejoindre' },
  { key: 'scanner', label: 'Scanner un billet', sous: 'Remise des lots au téléphone', icon: 'scan', route: '/pro/scanner' },
  { key: 'donnees', label: 'Mes contacts & stats', sous: 'Fichier client, trafic par support', icon: 'users', route: '/pro/donnees' },
  { key: 'compte', label: 'Mon profil', sous: 'Entreprise, RIB, factures, lots', icon: 'shop', route: '/pro/compte' },
]
/* Les pages existantes gardent leur cle : elles se rangent sous l une des quatre. */
const RANGEMENT: Record<string, string> = {
  accueil: 'operations', events: 'operations', super: 'operations', parcours: 'operations', operation: 'operations',
  lots: 'operations', com: 'operations',
  jeu: 'nouvelle', historique: 'operations',
  crm: 'donnees', gagnants: 'donnees', tracking: 'donnees',
  entreprise: 'compte', contrat: 'compte', banques: 'compte', commandes: 'compte',
}
const ICONS: Record<string, string> = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  shop: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M4 9h16"/>',
  game: '<rect x="2" y="6" width="20" height="12" rx="4"/><circle cx="8" cy="12" r="1.5"/><circle cx="16" cy="12" r="1.5"/>',
  bank: '<path d="M3 21h18M4 10h16M12 3l9 5H3z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="16" cy="16" r="1"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  star: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18.5h3"/>',
  join: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  flash: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 12h10"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
}
const C = CHARTE_PRO
/* Libelles de la barre basse mobile (5 entrees sur 390 px). */
const LIBELLE_COURT: Record<string, string> = { operations: 'Animations', flash: 'Flash', nouvelle: 'Nouvelle', scanner: 'Scanner', donnees: 'Contacts', compte: 'Profil' }

function Icon({ k }: { k: string }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[k] ?? '' }} />
}

export default function ProShell({ proName, proId, active, children }: { proName: string; proId: string; active: string; children: React.ReactNode }) {
  const q = proId ? `?pro=${encodeURIComponent(proId)}` : ''
  const actif = RANGEMENT[active] ?? active
  const [open, setOpen] = useState(false)
  useFermetureOverlay(open, () => setOpen(false))
  const page = NAV.find(n => n.key === actif)
  /* Droits donnes par le Super Admin (sql/06-droits-pro.sql) : une entree de menu
     dont le droit est retire disparait. Colonne absente : tout reste visible. */
  const [droits, setDroits] = useState<DroitsPro>(DROITS_DEFAUT)
  useEffect(() => {
    if (!proId) return
    let fini = false
    lireDroitsPro(proId).then(d => { if (!fini) setDroits(d) })
    return () => { fini = true }
  }, [proId])
  const navVisible = NAV.filter(n => n.key === 'rejoindre' ? droits.rejoindre_super_event : (n.key !== 'nouvelle' || peutOuvrirNouvelle(droits)))
  /* Barre basse mobile : 5 entrées au plus (390 px) ; « Rejoindre » reste dans le menu et sur l'accueil. */
  const navBas = navVisible.filter(n => n.key !== 'rejoindre' && n.key !== 'donnees')

  /* ACCES CONDITIONNE AU PAIEMENT (31/10) : un compte cree par « Ma premiere fois » reste
     « en_attente » jusqu'a la validation du paiement (virement valide par le SA, SEPA par le
     webhook). Tant que c'est le cas, seule la page « Mes commandes et factures » s'ouvre.
     Les comptes plus anciens (sans onboarding_source) ne sont pas concernes. Colonne absente
     (SQL pas encore applique) : pas de blocage. */
  const [acces, setAcces] = useState<'verif' | 'ok' | 'bloque'>(proId ? 'verif' : 'ok')
  useEffect(() => {
    if (!proId) return
    let fini = false
    ;(async () => {
      /* Sécurité pros (21/11) : statut et source par la fiche publique (RPC, sans coordonnées) ; RPC absente : lecture directe. */
      const { fiche, repli } = await lireFichePro(proId, supabase)
      let d: { statut?: string | null; onboarding_source?: string | null } | null = fiche
      let erreur = false
      if (repli) {
        const r = await supabase.from('pros').select('statut,onboarding_source').eq('id', proId).maybeSingle()
        d = r.data as { statut?: string; onboarding_source?: string } | null
        erreur = !!r.error
      }
      if (fini) return
      /* 13/12 (Romain) : plus de validation manuelle par Flowin. L'espace s'ouvre tout de suite ; le blocage ne revient
         que quand le paiement par carte sera branché (PAIEMENT_ACTIF), validé alors automatiquement. */
      setAcces(PAIEMENT_ACTIF && !erreur && d?.onboarding_source === 'premiere-fois' && (d?.statut ?? '') === 'en_attente' ? 'bloque' : 'ok')
    })()
    return () => { fini = true }
  }, [proId])
  const pageLibre = actif === 'compte' && active === 'commandes'

  /* Sans ?pro= dans l adresse : on retrouve le pro connecte et on recharge
     la meme page avec son identifiant. Personne de connecte : ecran de connexion. */
  const [sansPro, setSansPro] = useState<'cherche' | 'aucun' | null>(proId ? null : 'cherche')
  /* 10/11 (bug « Charvolin ») : une session encore ouverte sur l'appareil appartient à un AUTRE pro
     que celui de l'adresse -> on bascule sur le pro de la session (jamais l'espace d'un autre). */
  useEffect(() => {
    if (!proId) return
    let fini = false
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id
      if (!uid) return
      const { data: pro } = await supabase.from('pros').select('id').eq('auth_id', uid).maybeSingle()
      if (!fini && pro?.id && pro.id !== proId) {
        const u = new URL(window.location.href)
        u.searchParams.set('pro', pro.id)
        window.location.replace(u.toString())
      }
    })()
    return () => { fini = true }
  }, [proId])

  useEffect(() => {
    if (proId) return
    let fini = false
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id
      if (uid) {
        const { data: pro } = await supabase.from('pros').select('id').eq('auth_id', uid).maybeSingle()
        if (pro?.id && !fini) {
          const u = new URL(window.location.href)
          u.searchParams.set('pro', pro.id)
          window.location.replace(u.toString())
          return
        }
      }
      if (!fini) setSansPro('aucun')
    })()
    return () => { fini = true }
  }, [proId])

  const sidebar = (
    <aside className="pro-sidebar" style={{ width: 256, flexShrink: 0, background: C.carte, borderRight: `1px solid ${C.bordure}`, color: C.texte, padding: '22px 14px', height: 'calc(100dvh - var(--flowin-demo-h, 0px))', boxSizing: 'border-box', overflowY: 'auto' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: C.filet }} />
      <div style={{ padding: '4px 8px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Logo texte de la landing : « Flow » encre + « in » bleu. */}
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
          <span className="fl-logo">Flow<em>in</em> Event</span>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.12em', color: C.violet }}>PRO</span>
        </span>
        <button className="pro-drawer-close" onClick={() => setOpen(false)} aria-label="Fermer le menu" style={{ display: 'none', background: 'none', border: 'none', color: C.attenue, fontSize: 24, cursor: 'pointer', lineHeight: 1, minWidth: 44, minHeight: 44, marginRight: -10 }}>×</button>
      </div>
      <div style={{ background: C.fond, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: '11px 13px', marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: C.attenue }}>Établissement</div>
        <div style={{ fontSize: 14, fontWeight: 800, color: C.texte, lineHeight: 1.25, marginTop: 2 }}>{proName || 'Mon établissement'}</div>
      </div>
      {navVisible.map(n => {
        const on = n.key === actif
        return (
          <Link key={n.key} href={`${n.route}${q}`} data-nav={n.key} onClick={() => setOpen(false)} style={{ textDecoration: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '9px 10px', minHeight: 48, boxSizing: 'border-box', marginBottom: 5, borderRadius: 14, background: on ? C.violetClair : 'transparent', color: on ? C.violetFonce : C.texte }}>
              <span style={{ width: 34, height: 34, borderRadius: 11, background: on ? C.violet : C.fond, color: on ? '#fff' : C.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon k={n.icon} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 800 }}>{n.label}</span>
                <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.attenue }}>{n.sous}</span>
              </span>
            </div>
          </Link>
        )
      })}
    </aside>
  )

  const barreBasse = (
    <nav className="pro-bottom-nav" style={{ display: 'none' }}>
      {navBas.map(n => {
        const on = n.key === actif
        return (
          <Link key={n.key} href={`${n.route}${q}`} data-nav={n.key} style={{ textDecoration: 'none', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '9px 4px 8px', minHeight: 56, boxSizing: 'border-box', color: on ? C.violetFonce : C.attenue }}>
            <span style={{ color: on ? C.violet : C.attenue }}><Icon k={n.icon} /></span>
            <span style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.1, textAlign: 'center' }}>{LIBELLE_COURT[n.key] ?? n.label}</span>
          </Link>
        )
      })}
    </nav>
  )

  return (
    <div className={`pro-shell${open ? ' open' : ''}`} style={{ display: 'flex', minHeight: 'calc(100dvh - var(--flowin-demo-h, 0px))', background: C.fond, fontFamily: POLICE_PRO, fontSize: 14, color: C.texte }}>
      {/* Jetons de theme communs (accent violet) : public/flowin-theme.css */}
      <link rel="stylesheet" href="/flowin-theme.css" />
      <style dangerouslySetInnerHTML={{ __html: `
        :root { ${VARIABLES_CSS} ${VARIABLES_PRO_CSS} --sa-border:${C.bordure}; --sa-muted:${C.attenue}; --sa-text:${C.texte}; --sa-subtle:${C.subtil}; --sa-card:#fff; --sa-accent:${C.accent}; }
        .pro-shell input, .pro-shell select, .pro-shell textarea, .pro-shell button { font-family: ${POLICE_PRO}; }
        .pro-sidebar { position: sticky; top: 0; }
        body.flowin-demo .pro-sidebar { top: 24px; }
        .fl-logo { font-size: 22px; font-weight: 800; letter-spacing: -.045em; color: var(--fl-encre); line-height: 1; }
        .fl-logo em { color: var(--fl-bleu); font-style: normal; }
        .pro-drawer-backdrop, .pro-bottom-nav, .pro-hamburger { display: none; }
        @media (max-width: 860px) {
          .pro-sidebar { position: fixed; left: 0; top: 0; z-index: 40; transform: translateX(-100%); transition: transform .22s ease; }
          .pro-shell.open .pro-sidebar { transform: translateX(0); box-shadow: 8px 0 32px rgba(27,58,92,.18); }
          .pro-drawer-close { display: block !important; }
          .pro-shell.open .pro-drawer-backdrop { display: block; position: fixed; inset: 0; background: rgba(27,58,92,.35); z-index: 30; }
          .pro-main-pad { padding: 16px !important; padding-bottom: 78px !important; }
          .pro-bottom-nav {
            display: flex !important; position: fixed; left: 0; right: 0; bottom: 0; z-index: 35;
            background: #fff; border-top: 1.5px solid ${C.bordure};
            padding-bottom: env(safe-area-inset-bottom, 0px); box-shadow: 0 -6px 20px rgba(27,58,92,.08);
          }
          .pro-hamburger { display: inline-flex !important; }
          /* Audit 17/11 (expert 5) : zones de toucher >= 44 px sur telephone. */
          .pro-main-pad button, .pro-main-pad select, .pro-main-pad input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]) { min-height: 44px; }
          .pro-main-pad input[type=checkbox], .pro-main-pad input[type=radio] { width: 20px; height: 20px; }
        }
      ` }} />
      {sidebar}
      <div className="pro-drawer-backdrop" onClick={() => setOpen(false)} />
      <main style={{ flex: 1, minWidth: 0 }}>
        <div style={{ background: '#fff', borderBottom: `1px solid ${C.bordure}`, height: 54, padding: '0 24px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: C.attenue }}>
          <button className="pro-hamburger" onClick={() => setOpen(true)} aria-label="Menu" style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', color: C.accent, padding: 0, minWidth: 44, minHeight: 44, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}><Icon k="more" /></button>
          <span className="fl-logo" style={{ fontSize: 15 }}>Flow<em>in</em> Event</span><span>›</span><span style={{ fontWeight: 800, color: C.texte }}>{page?.label ?? 'Mes animations'}</span>
        </div>
        <div className="pro-main-pad" style={{ padding: 26, maxWidth: 1180 }}>
          {sansPro === 'cherche' && <div style={{ fontSize: 14, color: C.attenue }}>Chargement de votre espace…</div>}
          {sansPro === 'aucun' && (
            <div style={{ background: C.carte, border: `1px solid ${C.bordure}`, borderRadius: 18, padding: 30, maxWidth: 460, textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: C.texte }}>Connectez-vous à votre espace pro</div>
              <div style={{ fontSize: 13.5, color: C.attenue, margin: '6px 0 18px' }}>Vos animations, vos lots et vos contacts s&apos;affichent une fois connecté.</div>
              <Link href="/pro/connexion" style={{ display: 'inline-block', background: C.degrade, color: '#fff', borderRadius: 999, padding: '12px 26px', fontWeight: 800, fontSize: 14, textDecoration: 'none' }}>Se connecter</Link>
              <div style={{ fontSize: 13, color: C.attenue, marginTop: 14 }}>Pas encore de compte ? <Link href="/pro/premiere-fois" style={{ color: C.accent, fontWeight: 700 }}>Ma première fois</Link></div>
            </div>
          )}
          {sansPro === null && acces === 'verif' && <div style={{ fontSize: 14, color: C.attenue }}>Vérification de votre accès…</div>}
          {sansPro === null && acces === 'bloque' && !pageLibre && <AccesBloque proId={proId} />}
          {sansPro === null && (acces === 'ok' || (acces === 'bloque' && pageLibre)) && children}
          {/* 13/12 : « Installe Flowin » en carte, seulement après la mise en ligne ou l'inscription (?bienvenue). */}
          {sansPro === null && acces === 'ok' && <ProInstallation />}
        </div>
      </main>
      {barreBasse}
      <TablesMobiles />
    </div>
  )
}
