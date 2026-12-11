'use client'

/**
 * ACCUEIL — tableau de bord de reporting (maquette validee par Romain le
 * 26/10 : https://claude.ai/artifact/NLXLgEe1PTQANWCAygR44r).
 *
 * Remplace le kanban d events qui vivait ici (parti sur /dashboard/planning,
 * qui est lui-meme un kanban par statut, pas une liste d events a plat).
 * Accueil n est plus une vue d events : c est un
 * reporting (KPI + repartition joueurs) et des raccourcis vers les listes de
 * la sidebar -- « simplifier la vie, un visuel accessible, simple ».
 *
 * Donnees reelles uniquement : ville/genre/age_tranche existent bien sur
 * joueurs (lib/types.ts), genre est stocke 'H'/'F' (voir TombolaClient.tsx).
 * Le delta "+12% vs N-1" de la maquette etait un exemple fictif -- on n a pas
 * de moyen fiable de calculer un vrai delta, donc il n apparait pas ici.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { operationsReelles, superEventsReels, libelleDates } from '@/lib/operations'
import { useDashboard } from '@/contexts/DashboardContext'
import { Ico, IcoModule } from '@/lib/proicons'
import { ACCENT_ANIM, ACCENT_SUPER } from '@/lib/charte'
import { fetchSuperEvents, type SuperEvent } from '@/lib/nds'
import AlerteLotsRetires from '@/components/dashboard/AlerteLotsRetires'
import LogoSuperEvent from '@/components/dashboard/LogoSuperEvent'
import { ActionsSuperEvent, CarrouselCamemberts, Fenetre } from '@/components/dashboard/AccesSuperAdmin'
import CarrouselOrange, { carteBlanche, GRIS, type EcranOrange } from '@/components/pro/CarrouselOrange'
import { GrandChiffre, LigneTel, Pilule, TuileChiffre, COULEUR, TEINTE_SUPER, TEINTE_ANIM, TEINTE_MARINE, TEINTE_VERT, useTelephone, type ChiffreTel } from '@/components/dashboard/SaMobile'
import { periodeFr } from '@/components/dashboard/KanbanOnglets'
import { libelleModule, libelleStatut } from '@/lib/operations'

/* Charte : bleu animation, orange super event, jamais de violet (lib/charte.ts). */
const COULEURS_VILLE = [ACCENT_ANIM, '#F59E0B', '#10B981', ACCENT_SUPER, '#BE123C']
const COULEUR_HOMME = ACCENT_ANIM
const COULEUR_FEMME = '#DB2777'
const ORANGE_SE = '#C2410C'
const BLEU_ANIM = '#3B5CC4'

type Part = { label: string; n: number }

/** Regroupe des valeurs texte (deja normalisees par l appelant), triees par
 *  frequence, les moins frequentes fusionnees dans "Autres" au-dela de max. */
function repartir(valeurs: (string | null)[], max = 5): { parts: Part[]; nonRenseigne: number } {
  const compte = new Map<string, number>()
  let nonRenseigne = 0
  valeurs.forEach(v => {
    const t = (v ?? '').trim()
    if (!t) { nonRenseigne++; return }
    compte.set(t, (compte.get(t) ?? 0) + 1)
  })
  const tries = Array.from(compte.entries()).map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n)
  if (tries.length <= max) return { parts: tries, nonRenseigne }
  const tete = tries.slice(0, max - 1)
  const resteN = tries.slice(max - 1).reduce((s, p) => s + p.n, 0)
  return { parts: [...tete, { label: 'Autres', n: resteN }], nonRenseigne }
}

/* Statut reel d un super event, deduit des dates (le statut en base n est pas remis a jour). */
function enCoursOuAVenir(se: SuperEvent): 'en_cours' | 'a_venir' | null {
  if (!se.date_d) return se.status === 'live' ? 'en_cours' : se.status === 'upcoming' ? 'a_venir' : null
  const j = new Date(); j.setHours(0, 0, 0, 0)
  const d = new Date(se.date_d); d.setHours(0, 0, 0, 0)
  const f = new Date(se.date_f ?? se.date_d); f.setHours(23, 59, 59, 999)
  if (f < j) return null
  return d > j ? 'a_venir' : 'en_cours'
}

const CSS_ACCUEIL = `
.acc-tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px}
.acc-tuile{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:96px;min-width:0;padding:14px;text-align:left;font-family:inherit;cursor:pointer;color:var(--sa-text)}
.acc-tuile .lbl{font-size:15px;font-weight:800;overflow-wrap:anywhere}
.acc-tuile .n{font-size:22px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.acc-se{padding:14px;margin-bottom:10px;min-width:0}
.acc-se .nom{font-size:16px;font-weight:800;overflow-wrap:anywhere}
.acc-se .sub{font-size:13px;color:var(--sa-muted);margin-top:2px}
.acc-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.acc-actions .sa-btn{min-height:44px;font-size:14px;display:inline-flex;align-items:center;box-sizing:border-box}
.acc-se-liste{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}
.acc-kpis .sa-kpi-rep-lbl,.acc-kpis .sa-kpi-rep-sub{font-size:13px}
@media (max-width:900px){.acc-tuiles{grid-template-columns:repeat(2,minmax(0,1fr))}.acc-se-liste{grid-template-columns:minmax(0,1fr)}.acc h2{font-size:13px!important}}
`

export default function DashboardPage() {
  const router = useRouter()
  const { joueurs, events, partenaires, pros, lots, openDrawer } = useDashboard()

  const estDemo = (e: { pro_id: string | null; nom: string }) => e.pro_id === null && e.nom.startsWith('Démo')
  /* Compte 10/11 : animations = events sans super event (gabarit exclu) ;
     les stations d un super event sont des points de jeu, comptes a part. */
  const reels = useMemo(() => operationsReelles(events).filter(e => !estDemo(e) && !e.super_event_id), [events])
  const nbStations = useMemo(() => operationsReelles(events).filter(e => !!e.super_event_id).length, [events])

  const totalOptins = joueurs.filter(j => j.optin).length
  const totalGagnants = joueurs.filter(j => j.gains > 0).length
  const nbLive = reels.filter(e => e.status === 'live').length
  const nbUpcoming = reels.filter(e => e.status === 'upcoming').length
  const prosActifs = pros.filter(p => p.statut === 'valide').length
  const partenairesActifs = partenaires.filter(p => p.actif).length
  const sponsoring = partenaires.reduce((s, p) => s + (p.montant_sponsoring ?? 0), 0)
  const lotsUtilises = lots.filter(l => l.retire).length

  const kpis: { icone: string; val: string; lbl: string; sub: string; href: string }[] = [
    { icone: 'users', val: String(joueurs.length), lbl: 'Joueurs CRM', sub: `${totalOptins} opt-in · ${totalGagnants} gagnants`, href: '/dashboard/joueurs' },
    { icone: 'building', val: String(pros.length), lbl: 'Pros enregistrés', sub: `${prosActifs} validés`, href: '/dashboard/pros' },
    { icone: 'handshake', val: String(partenaires.length), lbl: 'Partenaires', sub: `${partenairesActifs} actifs`, href: '/dashboard/partenaires' },
    { icone: 'game', val: String(nbLive), lbl: 'Animations en cours', sub: `${nbUpcoming} à venir · ${nbStations} stations de super event`, href: '/dashboard/events' },
    { icone: 'chart', val: `${sponsoring.toLocaleString('fr-FR')} €`, lbl: 'Sponsoring généré', sub: `sur ${partenaires.length} partenaires`, href: '/dashboard/partenaires' },
    { icone: 'gift', val: `${lotsUtilises} / ${lots.length}`, lbl: 'Lots utilisés', sub: `${lots.length - lotsUtilises} encore disponibles`, href: '/dashboard/nds-lots' },
  ]

  /* Super events en cours ou a venir, ni gabarit ni tests. */
  const [supers, setSupers] = useState<SuperEvent[] | null>(null)
  useEffect(() => { fetchSuperEvents().then(l => setSupers(superEventsReels(l))) }, [])
  const supersActifs = useMemo(() => (supers ?? []).map(se => ({ se, etat: enCoursOuAVenir(se) })).filter(x => x.etat)
    .sort((a, b) => (a.etat === 'en_cours' ? 0 : 1) - (b.etat === 'en_cours' ? 0 : 1) || String(a.se.date_d ?? '').localeCompare(String(b.se.date_d ?? ''))), [supers])

  /* Raccourcis du haut : pictogramme, libelle et chiffre reel. Un chiffre non charge n est pas affiche. */
  const tuiles: { icone: string; lbl: string; n: number | null; href: string; couleur: string; statique?: boolean }[] = [
    /* Ordre d'origine (26/10) : « Animations » avant « Super Events ». */
    { icone: 'calendar', lbl: 'Animations', n: reels.length || null, href: '/dashboard/events', couleur: BLEU_ANIM },
    { icone: 'star', lbl: 'Super Events', n: supers ? supers.length : null, href: '/dashboard/super-events', couleur: ORANGE_SE },
    { icone: 'building', lbl: 'Pros', n: pros.length || null, href: '/dashboard/pros', couleur: BLEU_ANIM },
    { icone: 'users', lbl: 'Joueurs', n: joueurs.length || null, href: '/dashboard/joueurs', couleur: BLEU_ANIM },
    { icone: 'receipt', lbl: 'Bons et factures', n: null, href: '/dashboard/nds-bon-commande', couleur: BLEU_ANIM },
    { icone: 'pin', lbl: 'Carte', n: null, href: '/dashboard/carte-reseau', couleur: BLEU_ANIM },
  ]

  const villes = useMemo(() => repartir(joueurs.map(j => j.ville), 5), [joueurs])
  const ages = useMemo(() => repartir(joueurs.map(j => j.age_tranche), 5), [joueurs])
  const genres = useMemo(() => {
    const h = joueurs.filter(j => j.genre === 'H').length
    const f = joueurs.filter(j => j.genre === 'F').length
    const autres = joueurs.length - h - f
    const parts: Part[] = []
    if (h) parts.push({ label: 'Homme', n: h })
    if (f) parts.push({ label: 'Femme', n: f })
    return { parts, nonRenseigne: autres }
  }, [joueurs])
  const vers = (l: Part[]) => l.map(x => ({ valeur: x.label, n: x.n }))
  const camemberts = [
    { titre: 'Par sexe', parts: vers(genres.parts), unite: 'joueurs' },
    { titre: "Par tranche d'âge", parts: vers(ages.parts), unite: 'joueurs' },
    { titre: 'Par ville', parts: vers(villes.parts), unite: 'joueurs' },
  ]

  /* TÉLÉPHONE (Romain, 11/12 : « plus proche du parcours pro, simple ») : le même carrousel que l'accueil du
     commerce (components/pro/CarrouselOrange). Quatre écrans, un grand chiffre, quelques lignes, un bouton.
     Tous les chiffres sont ceux déjà calculés ci-dessus ; rien n'est retiré, les listes complètes sont à un toucher. */
  const tel = useTelephone()
  const [repartition, setRepartition] = useState(false)
  if (tel) {
    const nbEnCours = supersActifs.filter(x => x.etat === 'en_cours').length
    const nbAVenir = supersActifs.length - nbEnCours
    const animsVues = reels.filter(e => e.status === 'live').concat(reels.filter(e => e.status === 'upcoming')).slice(0, 3)
    const vide = (t: string) => <div style={{ ...carteBlanche, fontSize: 14, color: GRIS, textAlign: 'center' }}>{t}</div>
    /* ORDRE D'ORIGINE (accueil du 26/10, avant le 10/12) : d'abord les chiffres (Joueurs, Pros, Partenaires,
       Animations, Sponsoring, Lots), puis la répartition, puis les accès où « Animations » précède « Super Events ».
       L'Animation est le cœur du produit : elle passe avant le Super Event sur tous les écrans. */
    const tuilesChiffres: { c: ChiffreTel; sous?: string; href: string }[] = [
      { c: { n: joueurs.length || null, lbl: 'Joueurs', icone: 'users', couleur: COULEUR.anim }, sous: joueurs.length ? `${totalOptins} opt-in · ${totalGagnants} gagnants` : undefined, href: '/dashboard/joueurs' },
      { c: { n: pros.length || null, lbl: 'Pros', icone: 'building', couleur: COULEUR.marine }, sous: pros.length ? `${prosActifs} validés` : undefined, href: '/dashboard/pros' },
      { c: { n: partenaires.length, lbl: 'Partenaires', icone: 'handshake', couleur: COULEUR.vert }, sous: `${partenairesActifs} actifs`, href: '/dashboard/partenaires' },
      { c: { n: nbLive, lbl: 'Animations en cours', icone: 'game', couleur: COULEUR.anim }, sous: `${nbUpcoming} à venir`, href: '/dashboard/events' },
      { c: { n: `${sponsoring.toLocaleString('fr-FR')} €`, lbl: 'Sponsoring', icone: 'chart', couleur: COULEUR.vert }, sous: `${partenaires.length} partenaires`, href: '/dashboard/partenaires' },
      { c: { n: `${lotsUtilises} / ${lots.length}`, lbl: 'Lots utilisés', icone: 'gift', couleur: COULEUR.ambre }, sous: `${lots.length - lotsUtilises} disponibles`, href: '/dashboard/nds-lots' },
    ]
    const ecrans: EcranOrange[] = [
      {
        cle: 'chiffres', titre: 'Bonjour Romain', sous: 'Les chiffres', picto: 'chart', teinte: TEINTE_VERT,
        corps: (
          <>
            <div data-tuiles-chiffres style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8, marginBottom: 10 }}>
              {tuilesChiffres.map(t => <TuileChiffre key={t.c.lbl} c={t.c} sous={t.sous} grand onClick={() => router.push(t.href)} />)}
            </div>
            <LigneTel couleur={COULEUR.anim} icone="users" attribut="data-repartition" titre="Répartition des joueurs" sous="Sexe, âge, ville" onClick={() => setRepartition(true)} />
            <LigneTel couleur={COULEUR.marine} icone="receipt" titre="Bons et factures" onClick={() => router.push('/dashboard/nds-bon-commande')} />
          </>
        ),
        pied: <Pilule href="/dashboard/statistiques" teinte={TEINTE_VERT} attribut="data-statistiques"><Ico k="chart" size={18} />Statistiques</Pilule>,
      },
      {
        cle: 'animations', titre: 'Animations', sous: 'Hors super events', picto: 'calendar', teinte: TEINTE_ANIM,
        corps: (
          <>
            <GrandChiffre label="Animations en cours" n={nbLive} teinte={TEINTE_ANIM} sous={`${nbUpcoming} à venir · ${reels.length} au total`} />
            {animsVues.length === 0 && vide('Aucune animation en cours ou à venir')}
            {animsVues.map(e => (
              <LigneTel key={e.id} teinte={TEINTE_ANIM} visuel={<span style={{ flex: 'none', width: 44, height: 44, borderRadius: 14, background: COULEUR.anim + '1F', color: COULEUR.anim, display: 'grid', placeItems: 'center' }}><IcoModule module={e.module || 'quiz'} size={24} /></span>} titre={e.nom}
                sous={[pros.find(p => p.id === e.pro_id)?.nom, libelleModule(e.module)].filter(Boolean).join(' · ')}
                etat={{ lbl: libelleStatut(e.status), ton: e.status === 'live' ? 'vert' : 'ambre' }}
                onClick={() => openDrawer('event', e.id)} />
            ))}
            <LigneTel couleur={COULEUR.anim} icone="game" titre="Jeux" sous="Masters de jeux" onClick={() => router.push('/dashboard/jeux')} />
          </>
        ),
        pied: <Pilule href="/dashboard/events" teinte={TEINTE_ANIM} attribut="data-toutes-animations"><Ico k="calendar" size={18} />Toutes les animations</Pilule>,
      },
      {
        cle: 'super-events', titre: 'Super events', sous: 'En cours et à venir', picto: 'star', teinte: TEINTE_SUPER,
        corps: (
          <>
            <GrandChiffre label="Super events en cours" n={supers ? nbEnCours : null} teinte={TEINTE_SUPER}
              sous={supers ? `${nbAVenir} à venir · ${supers.length} au total` : undefined} />
            {supers !== null && supersActifs.length === 0 && vide('Aucun super event en cours')}
            {supersActifs.slice(0, 3).map(({ se, etat }) => {
              const n = events.filter(e => e.super_event_id === se.id).length
              return (
                <LigneTel key={se.id} attribut="data-accueil-se" teinte={TEINTE_SUPER} visuel={<LogoSuperEvent se={se} taille={44} />}
                  titre={se.nom} sous={periodeFr(se.date_d, se.date_f) || undefined}
                  etat={etat === 'en_cours' ? { lbl: 'En cours', ton: 'vert' } : { lbl: 'À venir', ton: 'ambre' }}
                  chiffre={n} unite={n > 1 ? 'stations' : 'station'} onClick={() => openDrawer('superevent', se.id)} />
              )
            })}
            <LigneTel couleur={COULEUR.se} icone="pin" titre="Carte" sous="Réseau des commerces" onClick={() => router.push('/dashboard/carte-reseau')} />
          </>
        ),
        pied: <Pilule href="/dashboard/super-events" teinte={TEINTE_SUPER} attribut="data-tous-se"><Ico k="star" size={18} />Tous les super events</Pilule>,
      },
      {
        cle: 'pros-joueurs', titre: 'Pros et joueurs', sous: 'Comptes et contacts', picto: 'users', teinte: TEINTE_MARINE,
        corps: (
          <>
            <GrandChiffre label="Joueurs" n={joueurs.length || null} teinte={TEINTE_MARINE}
              sous={joueurs.length ? `${totalOptins} opt-in · ${totalGagnants} gagnants` : undefined} />
            <LigneTel couleur={COULEUR.marine} icone="building" titre="Pros" sous={pros.length ? `${prosActifs} validés` : undefined} chiffre={pros.length || null} onClick={() => router.push('/dashboard/pros')} />
            <LigneTel couleur={COULEUR.vert} icone="handshake" titre="Partenaires" sous={`${partenairesActifs} actifs`} chiffre={partenaires.length} onClick={() => router.push('/dashboard/partenaires')} />
            <LigneTel couleur={COULEUR.anim} icone="users" titre="Liste des joueurs" onClick={() => router.push('/dashboard/joueurs')} />
          </>
        ),
        pied: <Pilule href="/dashboard/pros" teinte={TEINTE_MARINE} attribut="data-voir-pros"><Ico k="building" size={18} />Voir les pros</Pilule>,
      },
    ]
    return (
      <div className="acc acc-tel" data-accueil-tel style={{ padding: '10px 10px 0' }}>
        <AlerteLotsRetires />
        <CarrouselOrange ecrans={ecrans} nom="Accueil du Super Admin" />
        {repartition && (
          <Fenetre titre="Répartition des joueurs" fermer={() => setRepartition(false)} attribut="data-feuille-fermer">
            <CarrouselCamemberts vues={camemberts} />
          </Fenetre>
        )}
      </div>
    )
  }

  return (
    <div className="sa-content acc">
      <style dangerouslySetInnerHTML={{ __html: CSS_ACCUEIL }} />
      <AlerteLotsRetires />

      {/* 1. Raccourcis : grandes tuiles tactiles, deux colonnes sur telephone. */}
      <div className="acc-tuiles" data-tuiles>
        {tuiles.map(t => (
          <button key={t.lbl} className="sa-tile acc-tuile" data-tuile={t.lbl} onClick={() => router.push(t.href)} title={`Ouvrir ${t.lbl}`}>
            <span style={{ color: t.couleur, display: 'inline-flex' }}><Ico k={t.icone} size={28} /></span>
            <span className="lbl">{t.lbl}</span>
            {t.n != null && <span className="n" style={{ color: t.couleur }}>{t.n}</span>}
          </button>
        ))}
      </div>

      {/* 2. Super events en cours et a venir, avec leurs acces. */}
      <div className="sa-sec-h"><h2>Super events en cours et à venir</h2></div>
      {supers === null && <div className="sa-muted" style={{ fontSize: 14 }}>Chargement…</div>}
      {supers !== null && supersActifs.length === 0 && <div className="sa-muted" style={{ fontSize: 14 }}>Aucun super event en cours</div>}
      <div className="acc-se-liste">
        {supersActifs.map(({ se, etat }) => {
          const stations = events.filter(e => e.super_event_id === se.id)
          const proVue = se.pro_id ?? stations.find(e => e.pro_id)?.pro_id ?? null
          return (
            <div key={se.id} className="sa-tile acc-se" data-accueil-se={se.id} style={{ ['--sa-accent' as string]: ORANGE_SE, ['--sa-accent-dark' as string]: '#9A3412' } as React.CSSProperties}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LogoSuperEvent se={se} taille={36} />
                <div style={{ minWidth: 0 }}>
                  <div className="nom">{se.nom}</div>
                  <div className="sub">{etat === 'en_cours' ? 'En cours' : 'À venir'} · {libelleDates(se.date_d, se.date_f)}</div>
                  <div className="sub">{stations.length} station{stations.length > 1 ? 's' : ''}</div>
                </div>
              </div>
              <div className="acc-actions">
                <button className="sa-btn sm primary" onClick={() => openDrawer('superevent', se.id)}>Ouvrir la fiche</button>
                <ActionsSuperEvent seId={se.id} proId={proVue} stations={stations.map(e => ({ id: e.id, nom: e.nom, module: e.module, cfg: e.cfg }))} />
              </div>
            </div>
          )
        })}
      </div>

      {/* 3. Repartition des joueurs : un camembert par ecran. */}
      <div className="sa-sec-h"><h2>Répartition des joueurs</h2></div>
      <CarrouselCamemberts vues={camemberts} />

      <div className="sa-sec-h"><h2>Chiffres</h2></div>
      <div className="sa-kpi-rep-grid acc-kpis">
        {kpis.map(k => (
          <button key={k.lbl} className="sa-tile sa-kpi-rep" onClick={() => router.push(k.href)} title={`Ouvrir ${k.lbl}`}>
            <div className="sa-ico-badge"><Ico k={k.icone} size={30} /></div>
            <div className="sa-kpi-rep-txt">
              <div className="sa-kpi-rep-val">{k.val}</div>
              <div className="sa-kpi-rep-lbl">{k.lbl}</div>
              <div className="sa-kpi-rep-sub">{k.sub}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
