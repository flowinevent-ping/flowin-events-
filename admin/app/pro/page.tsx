import type { Metadata } from 'next'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { retourQuizFlowin } from '@/lib/pro'
import { fetchOperationsPro } from '@/lib/operations'
import { rangerParPeriode, type FiltreType } from '@/lib/rangementOperations'
import ProShell from '@/components/pro/ProShell'
import GrilleOperations, { Vignette } from '@/components/pro/GrilleOperations'
import AlerteLotsRetires from '@/components/pro/AlerteLotsRetires'
import CompteurMensuel from '@/components/pro/CompteurMensuel'
import { CHARTE_PRO as C } from '@/lib/charte'
import { CARD, MUTED, H1, SUB, BTN, BTN2 } from '@/lib/proui'
import { lireDroitsPro, peutOuvrirNouvelle } from '@/lib/droitsPro'
import { RapportProAvecContacts } from '@/components/pro/CrmProCharge'
import { BASE_CANONIQUE } from '@/lib/qrPermalien'
import AccueilCommerce from '@/components/pro/AccueilCommerce'
import MonMateriel from '@/components/pro/MonMateriel'

export const metadata: Metadata = { title: 'Mes animations — Flowin Pro' }
export const dynamic = 'force-dynamic'

interface Props { searchParams: { pro?: string; ev?: string; type?: string; bienvenue?: string; quiz?: string; delai?: string; liste?: string } }

const TYPES: { id: '' | 'event' | 'super'; label: string }[] = [
  { id: '', label: 'Toutes' },
  { id: 'event', label: 'Mes animations' },
  { id: 'super', label: 'Super events' },
]

/**
 * MES OPERATIONS — la porte d entree du pro (Romain, 16/09 nuit) :
 * petites vignettes, rangees En cours / A venir / Passees puis par mois et
 * annee. Le type (animation, super event) est un filtre.
 */
export default async function ProAccueilPage({ searchParams }: Props) {
  let proId = searchParams.pro ?? ''
  const evId = searchParams.ev ?? ''
  if (!proId && evId) {
    const { data: ev } = await supabase.from('events').select('pro_id').eq('id', evId).single()
    proId = ev?.pro_id ?? ''
  }
  const ops = await fetchOperationsPro(proId)
  /* Résumé global (spec du 10/11 soir) : toutes les stations du pro, agrégats seulement. */
  const idsGlobal = ops.operations.flatMap(o => o.stations.map(s => s.id))
  const anim = ops.operations.find(o => o.type === 'event' && o.status === 'live') ?? ops.operations.find(o => o.type === 'event')
  const st0 = anim?.stations[0]
  const lienJeu = st0 ? `${BASE_CANONIQUE}/parcours/${st0.module || 'nds2026'}?ev=${encodeURIComponent(st0.id)}` : null
  /* Droits donnes par le Super Admin (sql/06) : sans le droit, les boutons de creation disparaissent. */
  const droitsPro = await lireDroitsPro(proId)
  const peutCreer = peutOuvrirNouvelle(droitsPro)
  const peutRejoindre = droitsPro.rejoindre_super_event
  const proName = ops.proNom ?? 'Mon établissement'
  const q = proId ? `?pro=${encodeURIComponent(proId)}` : ''
  const et = q ? '&' : '?'
  const lien = (cle: string, onglet?: string) => `/pro/operation${q}${et}op=${encodeURIComponent(cle)}${onglet ? `&onglet=${onglet}` : ''}`
  const type = (searchParams.type === 'event' || searchParams.type === 'super' ? searchParams.type : null) as FiltreType
  const groupes = rangerParPeriode(ops.operations, type)
  const vueListe = searchParams.liste === '1' || !!type

  return (
    <ProShell proName={proName} proId={proId} active="operations">
      {searchParams.bienvenue === '1' && (
        <div style={{ ...CARD, border: `1.5px solid ${C.violet}`, background: C.violetClair }}>
          <div style={{ fontSize: 18, fontWeight: 900 }}>Bienvenue dans votre espace Flowin</div>
          <div style={{ fontSize: 13.5, ...MUTED, margin: '4px 0 12px', lineHeight: 1.55 }}>
            Votre espace est prêt. Préparez la suite :
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {peutCreer && <Link href={`/pro/nouvelle${q}${et}type=animation`} style={{ ...BTN, padding: '10px 18px', fontSize: 14, textDecoration: 'none' }}>1. Créer ma première animation</Link>}
            <Link href={`/pro/compte${q}${et}onglet=rib`} style={{ ...BTN2, padding: '9px 16px', fontSize: 13, textDecoration: 'none' }}>2. Mes coordonnées bancaires</Link>
            <Link href={`/pro/compte${q}${et}onglet=entreprise`} style={{ ...BTN2, padding: '9px 16px', fontSize: 13, textDecoration: 'none' }}>3. Vérifier ma fiche entreprise</Link>
          </div>
        </div>
      )}
      {searchParams.bienvenue === 'jeu' && (
        /* Retour du configurateur (Romain, 10/11/2026) : 3 messages courts. Le lien d'import mène au
           carrousel « Importer votre fichier client » (registre L13). */
        <div data-bienvenue-jeu style={{ ...CARD, border: `1.5px solid ${C.violet}`, background: C.violetClair }}>
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>Bienvenue dans votre espace Flowin</div>
          <div style={{ display: 'grid', gap: 8, fontSize: 14, lineHeight: 1.45 }}>
            {searchParams.quiz === '1' && <div>• Flowin vous recontacte avec votre quiz ({retourQuizFlowin(searchParams.delai)}).</div>}
            <div>• Votre QR code est utilisable dès maintenant sur vos supports : mesurez l’impact de chaque communication.</div>
            <div>• Complétez votre profil :</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href={`/pro/donnees/import${q}`} style={{ ...BTN2, textDecoration: 'none', fontSize: 13.5 }}>Importer votre fichier client</Link>
              <Link href={`/pro/compte${q}${et}onglet=entreprise`} style={{ ...BTN2, textDecoration: 'none', fontSize: 13.5 }}>Ajouter votre logo</Link>
            </div>
          </div>
        </div>
      )}
      {/* Lot 6 C (24/11/2026) : l'accueil est le carrousel du commerce. L'ancienne liste complète reste à /pro?liste=1
          (et avec un filtre de type) : rien n'est retiré, seulement rangé derrière « Toutes mes animations ». */}
      {!vueListe && (
        <AccueilCommerce proId={proId} proNom={proName} operations={ops.operations} peutCreer={peutCreer} peutRejoindre={peutRejoindre} />
      )}
      {!vueListe && <MonMateriel proId={proId} />}
      {vueListe && <>
      <AlerteLotsRetires partenaireId={ops.partenaire?.id ?? null} />
      <CompteurMensuel proId={proId} />
      <MonMateriel proId={proId} />
      {idsGlobal.length > 0 && (
        <div data-resume-pro style={{ ...CARD, marginBottom: 14 }}>
          <RapportProAvecContacts proId={proId} eventIds={idsGlobal} lien={lienJeu} nom="Résumé de vos animations" />
        </div>
      )}
      {/* 10/11 (controle) : action principale en premier, actions secondaires sur une ligne qui défile,
          cibles de 44 px, noms d'animation lisibles en entier sur téléphone. */}
      <style dangerouslySetInnerHTML={{ __html: `
        .pro-rangee { display: flex; gap: 8px; overflow-x: auto; -webkit-overflow-scrolling: touch; padding-bottom: 4px; margin-bottom: 12px; }
        .pro-rangee > a { flex-shrink: 0; white-space: nowrap; min-height: 44px; box-sizing: border-box; display: inline-flex; align-items: center; }
        .pro-accueil .sa-kb-chip { min-height: 40px; display: inline-flex; align-items: center; padding: 0 14px; font-size: 13px; }
        @media (max-width: 860px) {
          .pro-accueil .sa-kb-ligne { flex-wrap: wrap; }
          .pro-accueil .sa-kb-nom { white-space: normal; overflow: visible; flex-basis: calc(100% - 40px); }
        }
      ` }} />
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h1 style={H1}>Mes animations</h1>
          <div style={SUB}>En cours, à venir, passées.</div>
        </div>
      </div>
      <div className="pro-rangee">
        {peutCreer && <Link href={`/pro/nouvelle${q}${et}type=animation`} style={{ ...BTN, padding: '0 20px', fontSize: 14.5, textDecoration: 'none' }}>+ Nouvelle animation</Link>}
        {peutRejoindre && <Link href={`/pro/rejoindre${q}`} data-rejoindre style={{ ...BTN2, padding: '0 18px', fontSize: 14, textDecoration: 'none' }}>Rejoindre un Super Event</Link>}
        <Link href={`/pro/historique${q}`} style={{ ...BTN2, padding: '0 18px', fontSize: 14, textDecoration: 'none' }}>Historique</Link>
        <Link href={`/pro/parcours${q}`} style={{ ...BTN2, padding: '0 18px', fontSize: 14, textDecoration: 'none' }}>Aperçu mobile</Link>
        {/* Audit promesse L3 (19/11/2026) : le pro voit sa vignette sur la carte des commerces participants. */}
        <Link href="/carte-commerces" data-lien-carte style={{ ...BTN2, padding: '0 18px', fontSize: 14, textDecoration: 'none' }}>Carte des commerces</Link>
      </div>

      <div className="pro-rangee" style={{ marginBottom: 14 }}>
        {TYPES.map(t => {
          const on = (t.id || null) === type
          return (
            <Link key={t.id || 'toutes'} href={`/pro${q}${t.id ? `${et}type=${t.id}` : ''}`}
              style={{ borderRadius: 50, padding: '0 16px', fontWeight: 800, fontSize: 14, textDecoration: 'none',
                background: on ? C.degrade : '#fff', color: on ? '#fff' : C.accent, border: on ? 'none' : `1.5px solid ${C.bordureChamp}` }}>
              {t.label}
            </Link>
          )
        })}
      </div>

      {groupes.length === 0 && (
        <div style={{ ...CARD, textAlign: 'center', padding: 26 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{ops.operations.length ? 'Aucune animation de ce type' : 'Aucune animation pour le moment'}</div>
          <div style={{ fontSize: 13.5, ...MUTED, margin: '6px 0 14px' }}>{peutCreer ? 'Créez votre animation ou rejoignez un super event.' : 'Vos animations apparaîtront ici. Pour en créer, contactez Flowin.'}</div>
          {peutCreer && <Link href={`/pro/nouvelle${q}${et}type=animation`} style={{ ...BTN, textDecoration: 'none' }}>Commencer</Link>}
        </div>
      )}

      <div className="pro-accueil">
      <GrilleOperations groupes={groupes} vignette={op => (
        <Vignette op={op} href={lien(op.cle)} liens={[
          { label: 'QR et diffusion', href: lien(op.cle, 'diffusion') },
          { label: 'Rapport', href: lien(op.cle, 'trafic') },
          { label: 'Gagnants', href: lien(op.cle, 'gagnants') },
          { label: 'Lots', href: lien(op.cle, 'lots') },
        ]} />
      )} />
      </div>
      </>}
    </ProShell>
  )
}
