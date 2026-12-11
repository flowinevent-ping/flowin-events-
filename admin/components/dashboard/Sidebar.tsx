'use client'
import { deconnecterSA } from '@/lib/saSession'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useDashboard } from '@/contexts/DashboardContext'
import { supabase } from '@/lib/supabase'
import { Ico } from '@/lib/proicons'

interface NavItem {
  id: string
  label: string
  count?: number
  href: string
  live?: number
  /** Badge « alarme » (ambre) -- distinct du compteur neutre : signale une
   *  action en attente plutot qu un simple total. */
  alerte?: number
  external?: boolean
  nouvelOnglet?: boolean
}

/**
 * Ton du groupe -> couleur de son en-tete. Romain, captures a l appui :
 * « il manque de rangement, on ne voit pas bien Events et Super Event,
 * agrandis les en-tetes en couleur ». Les en-tetes faisaient 10px en gris
 * terne, identiques entre eux.
 */
type TonGroupe = 'se' | 'ev' | 'crm' | 'out' | 'sys'

interface NavGroup {
  group: string
  ton: TonGroupe
  items: NavItem[]
}

/* Refonte visuelle : icones SVG trait (meme registre que l'espace Pro), repli emoji si non mappe. */
const ICON_PATHS: Record<string, string> = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  gauge: '<path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z"/><path d="M12 12l4-4M8 12a4 4 0 0 1 4-4"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v5a6 6 0 0 1-12 0z"/><path d="M8 21h8M12 15v6"/>',
  handshake: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  star: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 14v4M12 10v8M17 6v12"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8a3 3 0 1 1 3-3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 1 1 3 3z"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-1 1.5-2 0-1.5 1-2 2-2H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l9 5V6L6 11H4a1 1 0 0 0-1 1z"/><path d="M18 8a4 4 0 0 1 0 8"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2z"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5 5h14l3 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  clipboard: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  gamepad: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M7 12h4M9 10v4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="14" r="1"/>',
  sparkles: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-2.4z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1"/><circle cx="16" cy="16" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="16" cy="8" r="1"/><circle cx="8" cy="16" r="1"/>',
}
const ICON_BY_ID: Record<string, string> = {
  accueil: 'home', pros: 'building', joueurs: 'users', gagnants: 'trophy', partenaires: 'handshake',
  events: 'calendar', planning: 'calendar', 'super-events': 'star', 'crm-pro': 'users',
  'wizard-super-event': 'sparkles', 'btob-prospects': 'target',
  'landing-page': 'globe', videotheque: 'film', pilotage: 'target', statistiques: 'chart', 'rapport-points': 'pin',
  'track-qr': 'link', 'nds-lots': 'gift', 'nds-resultat': 'calendar', 'nds-participants': 'users', 'nds-carte': 'map', 'carte-reseau': 'map', 'annonces-pro': 'users', 'offres-flash': 'sparkles',
  prospection: 'phone', 'nds-bon-commande': 'receipt', 'commandes-animation': 'receipt', 'nds-packs': 'gift',
  operations: 'gauge', banques: 'clipboard',
  'crm-landing': 'inbox', 'crm-retours': 'clipboard', cgv: 'receipt', jeux: 'gamepad', 'wizard-event': 'sparkles',
  'wizard-event-se': 'sparkles', 'wizard-pro': 'sparkles', 'envoi-masse': 'megaphone', 'apercu-pro': 'layout',
  'theme-parcours': 'layout',
  'demandes-rattachement': 'handshake',
  'facture-nds': 'receipt', commercial: 'receipt',
  'nds-bon-commande-co': 'receipt', 'commandes-animation-co': 'receipt', 'facture-nds-co': 'receipt', 'nds-packs-co': 'gift', 'cgv-co': 'receipt', 'visite-guidee': 'globe',
  roadmap: 'map', parametres: 'settings', maintenance: 'wrench', controle: 'check', 'emails-connexion': 'mail',
}
function SbIcon({ id }: { id: string }) {
  const p = ICON_PATHS[ICON_BY_ID[id]]
  if (!p) return null
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: p }} />
}

export default function Sidebar() {
  const router = useRouter()
  const pathname = usePathname()
  const { joueurs, events, partenaires, pros } = useDashboard()
  /* Le menu ne collabsait jamais sous 900px : sur telephone, le contenu vivait
     dans les ~55% de largeur restants, colonnes ecrasees et texte coupe.
     Panneau hors-ecran + bouton hamburger, visibles seulement sous ce seuil
     (CSS .sa-mobile-bar). Ferme automatiquement apres un choix de page. */
  const [ouvert, setOuvert] = useState(false)
  useEffect(() => { setOuvert(false) }, [pathname])

  const liveCount = events.filter(e => e.status === 'live').length

  /* Romain (21/10) : « ce serait pas mieux d'avoir ça dans l'onglet sur le
     côté avec une alarme ? » -- le bouton de relance groupée existait deja
     (/dashboard/gagnants), mais fallait le trouver. Badge ambre sur « Liste
     des gagnants », visible depuis n'importe quelle page : combien de
     gagnants confirmes attendent encore d'etre relances. Meme calcul que
     etatTirage() === 'confirme' (lib/operations.ts), refait en SQL pour ne
     recuperer qu'un compte, pas les lignes. */
  const [aRelancer, setARelancer] = useState(0)
  useEffect(() => {
    let vivant = true
    supabase.from('tirages').select('id', { count: 'exact', head: true })
      .neq('statut', 'annule').is('retire_at', null)
      .or('notifie_at.not.is.null,super_event_id.is.null')
      .then(({ count }) => { if (vivant) setARelancer(count ?? 0) })
    return () => { vivant = false }
  }, [])

  /**
   * REGROUPEMENT SEUL — aucune entree n est supprimee, aucune route ne dispa-
   * rait. Les 45 entrees sont toutes la ; elles changent de groupe et gagnent
   * une couleur. La profondeur (sous-onglets, fiches) est portee par les
   * drawers, pas par le menu.
   */
  /**
   * REGROUPEMENT SEUL — aucune entree n est supprimee, aucune route ne dispa-
   * rait. Elles changent de groupe et gagnent une couleur. La profondeur
   * (sous-onglets, fiches) est portee par les drawers, pas par le menu.
   *
   * MAJ 02/09, demandes de Romain :
   *  - « tout ce qui appartient seulement a NDS doit etre range dans un onglet
   *    NDS » -> groupe « NDS 2026 » en bas, qui rassemble les 10 outils propres
   *    a cette operation (tirage HTML borne a se-nds-2026, front, kit com,
   *    plaquettes, visuels, dossiers partenaires). Ils etaient jusqu ici
   *    melanges aux outils generiques, ce qui laissait croire qu ils
   *    marchaient pour n importe quelle operation.
   *  - « les jeux sont a part et peuvent fonctionner pour events et super
   *    events » -> groupe « Jeux » a lui seul, hors du groupe Events.
   *  - « il manque les sections CRM » -> le CRM rassemble desormais TOUTES les
   *    listes de personnes et d entreprises, y compris « CRM Participants »
   *    qui vivait sous Super events alors que c est une liste de gens.
   *
   * Ce qui reste sous « Super events » est ce qui se lit PAR operation et
   * fonctionne pour n importe laquelle — plus seulement pour NDS.
   */
  const groups: NavGroup[] = [
    {
      group: 'Accueil',
      ton: 'sys',
      items: [
        { id: 'accueil', label: 'Accueil', href: '/dashboard' },
        { id: 'planning', label: 'Planning', href: '/dashboard/planning' },
      ],
    },
    {
      group: 'Super events',
      ton: 'se',
      items: [
        { id: 'super-events', label: 'Super Events', href: '/dashboard/super-events' },
        { id: 'wizard-super-event', label: 'Créer un super event', href: '/dashboard/wizard-super-event' },
        { id: 'operations', label: 'Opérations (vue complète)', href: '/dashboard/operations' },
        { id: 'nds-lots', label: 'Stock des lots', href: '/dashboard/nds-lots' },
        { id: 'gagnants', label: 'Liste des gagnants', href: '/dashboard/gagnants', alerte: aRelancer },
        { id: 'nds-resultat', label: 'Résultat journalier', href: '/dashboard/nds-resultat' },
        { id: 'rapport-points', label: 'Rapport détaillé', href: '/dashboard/rapport-points' },
        { id: 'statistiques', label: 'Statistiques & résultats', href: '/dashboard/statistiques' },
        { id: 'track-qr', label: 'Origines du trafic', href: '/dashboard/track-qr' },
        { id: 'nds-carte', label: 'Carte du super event', href: '/dashboard/nds-carte' },
        { id: 'carte-reseau', label: 'Carte du réseau', href: '/dashboard/carte-reseau' },
        { id: 'annonces-pro', label: 'Annonces des commerces', href: '/dashboard/annonces-pro' },
        { id: 'offres-flash', label: 'Offres flash', href: '/dashboard/offres-flash' },
      ],
    },
    {
      group: 'Animations',
      ton: 'ev',
      items: [
        { id: 'events', label: 'Animations', count: events.length, live: liveCount, href: '/dashboard/events' },
        { id: 'wizard-event-se', label: 'Nouvelle animation', href: '/dashboard/wizard-event' },
        { id: 'theme-parcours', label: 'Thème des parcours', href: '/dashboard/theme-parcours' },
      ],
    },
    {
      /* A part, volontairement : un jeu n appartient ni a un event ni a un
         super event, il sert aux deux. */
      group: 'Jeux',
      ton: 'ev',
      items: [
        { id: 'jeux', label: 'Masters de jeux', count: 6, href: '/dashboard/jeux' },
        { id: 'banques', label: 'Banques de questions', href: '/dashboard/banques' },
      ],
    },
    {
      group: 'CRM',
      ton: 'crm',
      items: [
        { id: 'nds-participants', label: 'CRM — Passages par station', href: '/dashboard/nds-participants' },
        { id: 'crm-pro', label: 'CRM pro (toutes ses opérations)', href: '/dashboard/crm-pro' },
        { id: 'joueurs', label: 'Joueurs — fiches contact', count: joueurs.length, href: '/dashboard/joueurs' },
        { id: 'pros', label: 'Pros', count: pros.length, href: '/dashboard/pros' },
        { id: 'wizard-pro', label: 'Créer un pro', href: '/dashboard/wizard-pro' },
        { id: 'partenaires', label: 'Partenaires (fiche commerce)', count: partenaires.length, href: '/dashboard/partenaires' },
        { id: 'apercu-pro', label: 'Aperçu Pro', href: '/dashboard/apercu-pro' },
        { id: 'demandes-rattachement', label: 'Demandes de participation', href: '/dashboard/demandes-rattachement' },
        { id: 'crm-landing', label: 'CRM Landing pages', href: '/dashboard/crm-landing' },
        { id: 'crm-retours', label: 'Retours CRM', href: '/dashboard/crm-retours' },
        { id: 'prospection', label: 'Prospection', href: '/dashboard/prospection' },
        { id: 'btob-prospects', label: 'Prospects B2B', href: '/dashboard/btob-prospects' },
      ],
    },
    {
      /* Romain (10/11) : « un accès direct à la modification du prix et des infos, copie de ce
         qui est publié ». Groupe Commercial : offres et prix, CGV, bons de commande, factures,
         plaquettes. Les entrees existantes y sont RANGEES, aucune n est supprimee. */
      group: 'Commercial',
      ton: 'crm',
      items: [
        { id: 'commercial', label: 'Offres et prix (publié)', href: '/dashboard/commercial' },
        { id: 'nds-packs', label: 'Packs de participation', href: '/dashboard/nds-packs' },
        { id: 'cgv', label: 'CGV & légal', href: '/dashboard/cgv' },
        { id: 'commandes-animation', label: 'Commandes Animation', href: '/admin-commandes-animation.html', external: true },
        { id: 'nds-bon-commande', label: 'Bons de commande & factures', href: '/dashboard/nds-bon-commande' },
        { id: 'facture-nds', label: 'Générer une facture', href: '/facture-nds.html', external: true },
        /* 09/12 : e-mail « Ton compte Flowin est prêt » (NDS 2026), préparation seulement, envoi verrouillé. */
        { id: 'diffusion-compte', label: 'Diffusion', href: '/dashboard/diffusion-compte' },
      ],
    },
    {
      group: 'Comm & outils',
      ton: 'out',
      items: [
        { id: 'landing-page', label: 'Landing pages & outils commerciaux', href: '/dashboard/landing-page' },
        { id: 'videotheque', label: 'Vidéothèque', href: '/dashboard/videotheque' },
        { id: 'envoi-masse', label: 'Envoi en masse', href: '/dashboard/envoi-masse' },
        { id: 'visite-guidee', label: 'Visite guidée Flowin', href: '/visite-guidee/index.html', nouvelOnglet: true },
        /* REGRESSION 10/11 : ces entrees etaient ici avant le groupe « Commercial ». Elles restent
           AUSSI a leur ancienne place (ids distincts) : rien ne disparait de l endroit ou Romain les cherche. */
        { id: 'nds-bon-commande-co', label: 'Bons de commande & factures', href: '/dashboard/nds-bon-commande' },
        { id: 'commandes-animation-co', label: 'Commandes Animation', href: '/admin-commandes-animation.html', external: true },
        { id: 'facture-nds-co', label: 'Générer une facture', href: '/facture-nds.html', external: true },
        { id: 'nds-packs-co', label: 'Packs de participation', href: '/dashboard/nds-packs' },
        { id: 'cgv-co', label: 'CGV & légal', href: '/dashboard/cgv' },
        { id: 'pilotage', label: 'Pilotage', href: '/dashboard/pilotage' },
      ],
    },
    {
      group: 'Système',
      ton: 'sys',
      items: [
        { id: 'roadmap', label: 'Feuille de route', href: '/dashboard/roadmap' },
        { id: 'parametres', label: 'Paramètres', href: '/dashboard/parametres' },
        { id: 'controle', label: 'Contrôle', href: '/dashboard/controle' },
        { id: 'emails-connexion', label: 'Emails de connexion', href: '/dashboard/emails-connexion' },
        { id: 'maintenance', label: 'Maintenance', href: '/dashboard/maintenance' },
      ],
    },
  ]

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard'
    return pathname.startsWith(href)
  }

  /* Accordeon par groupe (Romain, 18/09) : « en cliquant sur le titre, deployer
     la liste qui le concerne, sans sortir la totalite des elements ; en
     cliquant une deuxieme fois ca le referme ». Replie par defaut, sauf le
     groupe qui contient la page en cours -- toujours voir ou on est. */
  const [ouverts, setOuverts] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const actif = groups.find(g => g.items.some(it => isActive(it.href)))
    /* Un groupe replie cachait aussi son badge « alarme » -- Romain (21/10) :
       « ce serait pas mieux d'avoir ça [...] avec une alarme ? ». Deplie
       aussi tout groupe qui en porte une, pour qu'elle soit vue sans devoir
       d'abord deviner ou cliquer. */
    const avecAlerte = groups.filter(g => g.items.some(it => (it.alerte ?? 0) > 0))
    setOuverts(prev => {
      const n = new Set(prev)
      if (actif) n.add(actif.group)
      avecAlerte.forEach(g => n.add(g.group))
      let identique = n.size === prev.size
      if (identique) n.forEach(x => { if (!prev.has(x)) identique = false })
      return identique ? prev : n
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, aRelancer])
  function basculerGroupe(nom: string) {
    setOuverts(prev => {
      const n = new Set(prev)
      if (n.has(nom)) n.delete(nom); else n.add(nom)
      return n
    })
  }

  return (
    <>
      {/* Barre mobile : masquee au-dela de 900px (voir globals.css) */}
      <div className="sa-mobile-bar">
        <button className="sa-mobile-burger" onClick={() => setOuvert(true)} aria-label="Ouvrir le menu">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
        <span className="sa-sb-logo-dot" />
        <span className="sa-mobile-titre">Flow<em>in</em> Event</span>
      </div>
      {ouvert && <div className="sa-sb-backdrop" onClick={() => setOuvert(false)} />}
    <div className={`sa-sb${ouvert ? ' open' : ''}`}>
      {/* Logo */}
      <div className="sa-sb-logo">
        <div className="sa-sb-logo-dot" />
        <span>Flow<em>in</em> Event</span>
      </div>

      {/* Navigation */}
      <div className="sa-sb-main">
        {groups.map(g => {
          const deploye = ouverts.has(g.group)
          return (
          <div key={g.group} className="sa-sb-bloc">
            <button type="button" className={`sa-sb-group ton-${g.ton}`} aria-expanded={deploye} onClick={() => basculerGroupe(g.group)}>
              <span className="sa-sb-group-bar" />
              <span className="sa-sb-group-label">{g.group}</span>
              <svg className="sa-sb-group-chevron" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
            </button>
            {deploye && g.items.map(item => (
              <button
                key={item.id}
                className={`sa-sb-item${isActive(item.href) ? ' active' : ''}`}
                onClick={() => { if (item.nouvelOnglet) { window.open(item.href, '_blank', 'noopener') } else if (item.external) { window.location.href = item.href } else { router.push(item.href) } }}
              >
                <span className="sa-sb-icon"><SbIcon id={item.id} /></span>
                <span className="sa-sb-label">{item.label}</span>
                {item.live ? (
                  <span className="sa-sb-badge live">{item.live} live</span>
                ) : item.alerte ? (
                  <span className="sa-sb-badge alerte" title="Gagnants confirmés, lot pas encore retiré"><Ico k="bell" size={13} style={{ marginRight: 5, verticalAlign: -2 }} />{item.alerte}</span>
                ) : item.count !== undefined && item.count > 0 ? (
                  <span className="sa-sb-badge">{item.count}</span>
                ) : null}
              </button>
            ))}
          </div>
          )
        })}
      </div>

      {/* User */}
      <div className="sa-sb-user">
        <div className="sa-sb-avatar">R</div>
        <div>
          <div className="sa-sb-username">Romain</div>
          <div className="sa-sb-userrole">Super Admin</div>
        </div>
        <button type="button" className="sa-sb-logout" title="Se déconnecter" aria-label="Se déconnecter"
          onClick={() => { deconnecterSA(); window.location.reload() }}
          style={{ marginLeft: 'auto', border: '1px solid rgba(255,255,255,.18)', background: 'transparent', color: 'inherit', borderRadius: 8, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', minHeight: 36 }}>
          Déconnexion
        </button>
      </div>
    </div>
    </>
  )
}
