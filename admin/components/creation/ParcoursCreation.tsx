'use client'
import BoutonVideo from '@/components/BoutonVideo'

/**
 * PARCOURS DE CREATION — un seul composant pour le pro et pour le Super Admin.
 *
 * Romain, 29/10 : « si Super Admin crée une animation, c'est pour le
 * onboarding d'un pro. On doit retrouver la même interface chez le pro que
 * dans Super Admin, avec des droits différents, mais les deux doivent être
 * identiques. Même chose pour le Super Event. » Les codes visuels sont ceux
 * de la maquette « Parcours Pro Flowin » validee par Romain : pastilles
 * d'etapes numerotees, cartes a halo, apercu du vrai jeu en direct a droite,
 * tuiles QR a la fin.
 *
 *   0. Que voulez-vous faire ?
 *        pro : créer une animation · rejoindre un super event
 *              · proposer un super event a Flowin
 *        SA  : créer une animation · intégrer un super event
 *              · créer un super event
 *   1. L'animation / le super event   2. Jeu   3. Lots
 *   [4. Participants — super event, SA]   fin. Diffusion & QR
 *
 * Lot QR (31/10) : a l etape Lots, choix du tirage (manuel / automatique a une
 * date) et de la publication de la liste des gagnants (events.cfg.tirage,
 * cfg.publierGagnants) ; a l etape Diffusion, le pro cree ses QR traces
 * (nom, support, physique / digital), enregistres et publies des la creation
 * (qr_stations) -- plus de « QR de suivi prepare par Flowin ».
 *
 * Droits (seule difference entre les deux modes) :
 *   - le pro REJOINT un super event par une demande, validee ensuite par le SA ;
 *     il ne cree pas de super event : il en propose la creation a Flowin ;
 *   - le SA rattache directement (la demande est creee puis approuvee par la
 *     meme fonction que l'ecran Demandes de participation) et cree les super
 *     events, avec leurs lots et leurs pros participants.
 *
 * Ecritures : creerAnimation (lib/pro.ts), demandes_rattachement_super_event
 * (+ RPC approuver_demande_rattachement cote SA), creerSuperEvent (lib/nds.ts)
 * + se_lots, crm_retours (demandes adressees a Flowin). Aucune table nouvelle.
 */

import { REGLEMENT, OFFRES_ANIMATION, OPTION_QUIZ_FLOWIN, OPTION_CUSTOMISATION, lienBonCommande, referenceVirement, prixOptionQuiz, PAIEMENT_ACTIF, type CleOffreAnimation } from '@/lib/reglement'
import { NavCarrousel, useGlisser } from '@/components/pro/Carrousel'
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase, supabasePublic } from '@/lib/supabase'
import { creerAnimation, enregistrerDemandeQuiz, enregistrerDemandeSuperEvent } from '@/lib/pro'
import type { Banque, QuestionQuiz } from '@/lib/banques'
import { creerBanque, enregistrerBanque, nouvelleQuestionQuiz } from '@/lib/banques'
import { creerSuperEvent, slugSuperEvent, type SuperEvent } from '@/lib/nds'
import type { PackParticipation } from '@/lib/commercial'
import { GABARIT_MODULE, GABARIT_NOM, sorteBanque } from '@/lib/gabarit'
import { libelleModule, libelleDates } from '@/lib/operations'
import { SECTEURS_PRO, ficheProVide } from '@/lib/proCreation'
import { CHARTE_PRO as C, ACCENT_ANIM, ACCENT_SUPER } from '@/lib/charte'
import { CARD, CHAMP, LABEL, BTN, BTN2, MUTED, choix } from '@/lib/proui'
import { Ico, IcoModule } from '@/lib/proicons'
import { uploaderLogo, redimensionnerImage } from '@/lib/upload'
import { geocoderAdresse } from '@/lib/geocodage'
import SuperEventMap from '@/app/se/_components/SuperEventMap'
import ConfigJeu from '@/components/dashboard/ConfigJeu'
import ApercuJeu from '@/components/parcours/ApercuJeu'
import BilletApercu from '@/components/parcours/BilletApercu'
import { BASE_CANONIQUE } from '@/lib/qrPermalien'
import QrTraces, { FormulaireQr, BadgeTypeQr, REGLE_TYPE_QR } from '@/components/operations/QrTraces'
import { ChoixTirage, erreurTirage, cfgDepuisTirage, libelleDateTirage, localVersIso, lienListeGagnants, type ConfigTirage } from '@/components/operations/ReglageTirage'
import { creerQrTrace, QR_PAR_DEFAUT, type TypeQr } from '@/lib/qrTraces'
import SelecteurLot, { RecapLots, LogoSuperEvent, CarteSuperEvent } from '@/components/masters/SelecteurLot'
import PersoMaster, { ChoixAchat, cfgMaster, MASTER_VIDE, type EtatMaster } from '@/components/masters/PersoMaster'
import { DROITS_DEFAUT, type DroitsPro } from '@/lib/droitsPro'
import { inscrirePro, statutDemande } from '@/lib/inscriptionPro'
import QRCode from 'qrcode'
import { Celebration } from '@/components/creation/EnLigne'
import { messageFr } from '@/lib/erreursFr'
import PrecisionAutre from '@/components/creation/PrecisionAutre'
import SelectActivite from '@/components/creation/SelectActivite'
import { SECTEUR_AUTRE, nettoyerPrecision, categorieAvecPrecision, lireActivite, lireSecteurAutre } from '@/lib/proCreation'
import { texteDemandePack, packsPourSuperEvent } from '@/lib/commercial'
import { estFeteHautMoyenPays, cfgApercuDemo, estSuperEventDemo, FHMP_DEMO } from '@/lib/demoFetes'
import { retourSur } from '@/lib/retour'
import { estDemo } from '@/lib/demo'
import { colonnePhasePresente } from '@/lib/superEventLots'
import { aujourdhui, veille, LIBELLE_PHASE, ORANGE_SE, type Phase } from '@/lib/superEventPhases'

type TypeOp = 'animation' | 'rejoindre' | 'super' | 'demande'
/** `visiteur` : page publique /rejoindre, sans compte : on peut tout parcourir, mais l'envoi exige un compte pro. */
export type ModeParcours = 'pro' | 'sa' | 'visiteur'
type Lot = { id: string; nom: string; quantite: number; valeur: number; type: 'tirage' | 'instantane'; conditions: string }

export interface ProNouvelle {
  id: string; nom: string | null; secteur: string | null; adresse: string | null
  code_postal: string | null; ville: string | null; email: string | null; tel: string | null
  contact: string | null; partenaire_id: string | null; statut: string | null
}
export interface SuperOuvert extends SuperEvent { frais_pro?: number | null; station?: string | null; lat?: number | null; lng?: number | null }
/** Ligne du CRM pro proposee a l etape « Participants » d un super event (SA). */
export interface ProCatalogue { id: string; nom: string | null; contact: string | null; ville: string | null; tel: string | null; email: string | null; secteur: string | null }

/* GABARIT_MODULE vaut 'quiz' (lib/gabarit.ts) : une seule entree, avec le
   libelle du gabarit (le bonus est optionnel). */
const JEUX: { m: string; t: string; s: string; banque: boolean }[] = [
  { m: GABARIT_MODULE, t: GABARIT_NOM, s: 'Questions à choix multiple, bonus de rattrapage optionnel', banque: true },
  { m: 'spin', t: 'Roue de la fortune', s: 'Tirage instantané, segments = lots', banque: false },
  { m: 'tombola', t: 'Tombola', s: 'Inscription + grand tirage', banque: false },
  { m: 'vote', t: 'Vote', s: 'Vote produits / artistes', banque: false },
]
/* Categories de commerce : lib/activites.ts (liste structuree par familles, source unique) ; SelectActivite. */
const TEL_FLOWIN = '04 93 59 91 37'
const MAIL_FLOWIN = 'flowinevent@gmail.com'
const BASE = BASE_CANONIQUE
/** Banques ecrites pour une seule station NDS2026 : rangees a part (PR #67). */
const BANQUES_STATION_NDS = ['bq-nds-bar', 'bq-nds-caisses', 'bq-nds-ecrans', 'bq-nds-tablette']
const lotVide = (type: Lot['type'] = 'tirage'): Lot => ({ id: 'l' + Math.random().toString(36).slice(2, 8), nom: '', quantite: 5, valeur: 0, type, conditions: '' })
const PRO_VIDE: ProNouvelle = { id: '', nom: null, secteur: null, adresse: null, code_postal: null, ville: null, email: null, tel: null, contact: null, partenaire_id: null, statut: null }

/* Volet C — 3 questions de depart : du texte-gabarit, JAMAIS une vraie
   question (aucun fait invente). */
function suggestionsExemples(): QuestionQuiz[] {
  const base = (texte: string): QuestionQuiz => ({ ...nouvelleQuestionQuiz(), texte, options: ['Réponse à corriger', 'Réponse à corriger', 'Réponse à corriger', 'Réponse à corriger'] })
  return [
    base('Exemple à modifier — une question sur votre commerce'),
    base('Exemple à modifier — une question sur votre quartier ou votre ville'),
    base('Exemple à modifier — une question sur vos produits ou votre savoir-faire'),
  ]
}

function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display: 'block', marginBottom: 14 }}><span style={LABEL}>{label}</span>{children}</label>
}
function Titre({ t, s }: { t: string; s?: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 18, fontWeight: 800 }}>{t}</div>
      {s && <div style={{ fontSize: 13, ...MUTED, marginTop: 3, lineHeight: 1.5 }}>{s}</div>}
    </div>
  )
}

/* Codes visuels de la maquette « Parcours Pro Flowin » : cartes a halo,
   pastilles d etapes numerotees, tuiles QR, bloc d aide. */

/* ── LOT 3-2 : Rejoindre un super event en 3 ecrans (maquette docs/maquette/lot3-2-rejoindre.html) ─────────────────── */
function IcoCoche() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
}
/** Bande orange (couleur Super Event) : pastille « Rejoindre », logo, progression Station / Lot / Billets / Envoi (maquette 10/12 : aucun prix). */
function BandeRejoindre({ etape, rubrique = 'Rejoindre' }: { etape: 1 | 2 | 3 | 4; rubrique?: string }) {
  const noms = ['Station', 'Lot', 'Billets', 'Envoi']
  return (
    <div className="rj-bande">
      <div className="rj-plq"><span className="rj-rub">{rubrique}</span><span className="rj-plaque"><LogoSuperEvent taille={26} /></span></div>
      <div className="rj-prog" role="group" aria-label={`Étape ${etape} sur ${noms.length}`}>
        <div className="rj-gs">
          {noms.map((n, k) => (
            <div key={n} className={`rj-g${k + 1 < etape ? ' done' : k + 1 === etape ? ' cur' : ''}`}><i /><span>{k + 1 < etape && <IcoCoche />}{n}</span></div>
          ))}
        </div>
        <div className="rj-nn">{etape}<small>/{noms.length}</small></div>
      </div>
    </div>
  )
}
/** QR (lien public du super event) : le seul QR qui existe avant la validation ; celui de la station est cree a la validation. */
function QrOperation({ url }: { url: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 380 }).then(setSrc, () => setSrc('')) }, [url])
  return src
    ? <img src={src} alt="QR du super event" width={170} height={170} style={{ display: 'block', margin: '0 auto' }} />
    : <div style={{ width: 170, height: 170, margin: '0 auto', background: '#F4F6F9', borderRadius: 8 }} />
}
const RJ_CSS = `
.rj{max-width:480px;margin:0 auto;min-height:calc(100dvh - 116px);display:flex;flex-direction:column;background:#F4F6F9;border-radius:0 0 26px 26px;color:#1B3A5C}
.rj *{box-sizing:border-box}
.rj-bande{background:linear-gradient(135deg,#C2410C 0%,#E05A0E 55%,#FF8A14 100%);color:#fff;border-radius:0 0 26px 26px;box-shadow:0 14px 28px -16px rgba(120,30,0,.6);padding:10px 18px 4px;flex:none}
.rj-plq{display:flex;align-items:center;justify-content:space-between;gap:12px}
.rj-rub{background:#fff;color:#C2410C;font-weight:900;font-size:13px;letter-spacing:.1em;text-transform:uppercase;padding:3px 10px;border-radius:99px}
.rj-plaque{background:#fff;border-radius:14px;padding:4px 10px;line-height:1}
.rj-prog{display:flex;align-items:flex-end;gap:10px}
.rj-gs{flex:1;display:flex;gap:6px}
.rj-g{flex:1;min-height:44px;display:flex;flex-direction:column;justify-content:center;gap:5px}
.rj-g i{display:block;height:6px;border-radius:6px;background:rgba(255,255,255,.35);position:relative;overflow:hidden}
.rj-g.done i::after,.rj-g.cur i::after{content:"";position:absolute;inset:0;background:#fff}
.rj-g.cur i::after{right:50%}
.rj-g span{font-size:13px;font-weight:800;color:rgba(255,255,255,.9);display:flex;align-items:center;gap:4px;white-space:nowrap}
.rj-nn{font-size:20px;font-weight:900;line-height:1;padding-bottom:16px}
.rj-nn small{font-size:13px;opacity:.9}
.rj-corps{flex:1 1 auto;display:flex;flex-direction:column;gap:10px;padding:12px 18px 0}
.rj-centre{align-items:center;text-align:center;gap:8px}
.rj-t{font-size:24px;font-weight:900;line-height:1.15;margin:0}
.rj-s{font-size:14px;color:#52647A;line-height:1.35;margin:2px 0 0}
.rj-carte{border-radius:20px;overflow:hidden;border:1px solid #DCE3EC}
.rj-ok{display:flex;gap:12px;align-items:center;background:#fff;border:2px solid #C2410C;border-radius:18px;padding:10px 14px}
.rj-ok b{display:block;font-size:16.5px;line-height:1.2}
.rj-ok small{font-size:13px;color:#52647A;font-weight:600}
.rj-ok>div{flex:1;min-width:0}
.rj-neutre{border-color:#DCE3EC}
.rj-coche{flex:none;width:28px;height:28px;border-radius:50%;background:#C2410C;color:#fff;display:grid;place-items:center}
.rj-moment{display:flex;align-items:center;gap:10px;background:#FFF1E8;border:1.5px solid #F8D3BC;border-radius:16px;padding:10px 14px;font-size:15px;font-weight:800;color:#9A3412}
.rj-pk{background:#fff;border:1.5px solid #DCE3EC;border-radius:16px;padding:0 14px}
.rj-pk.on{border-color:#C2410C;box-shadow:0 10px 22px -16px rgba(194,65,12,.8)}
.rj-pk-ent{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;background:none;border:0;padding:0;font-family:inherit;color:inherit;cursor:pointer;text-align:left}
.rj-pk-ent b{font-size:16px;flex:1}
.rj-pk-ent strong{font-size:15px;font-weight:800;white-space:nowrap}
.rj-rd{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid #DCE3EC;display:grid;place-items:center}
.rj-pk.on .rj-rd{border-color:#C2410C}
.rj-rd i{width:12px;height:12px;border-radius:50%;background:#C2410C}
.rj-chev{width:20px;height:20px;color:#52647A;display:grid;place-items:center}
.rj-pk.on .rj-chev{transform:rotate(180deg);color:#C2410C}
.rj-pk ul{list-style:none;padding:0 0 12px 32px;margin:0;font-size:14px;font-weight:600;color:#52647A;line-height:1.5}
.rj-pk li::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#C2410C;margin-right:8px;vertical-align:middle}
.rj-pk em{font-style:normal;font-size:13px;font-weight:800;background:#FFF1E8;color:#9A3412;border-radius:99px;padding:1px 8px}
.rj-pied{flex:none;padding:10px 18px 14px;display:flex;flex-direction:column;gap:2px}
.rj-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:54px;border:0;border-radius:99px;font:inherit;font-weight:900;font-size:17px;color:#fff;background:linear-gradient(135deg,#C2410C,#FF8A14);box-shadow:0 12px 22px -12px rgba(194,65,12,.85);text-decoration:none;cursor:pointer}
.rj-btn:disabled{opacity:.55;cursor:default}
.rj-lien{background:none;border:0;padding:0;font:inherit;font-weight:800;font-size:14px;color:#C2410C;text-decoration:underline;cursor:pointer;display:inline-flex;align-items:center;min-height:44px}
.rj-bas{justify-content:center;display:flex}
.rj-modif{padding:0 4px}
.rj-err{font-size:13px;color:#B45309;font-weight:700;line-height:1.4}
.rj-qr{background:#fff;border:2px solid #C2410C;border-radius:22px;padding:12px 14px 6px;box-shadow:0 14px 28px -16px rgba(194,65,12,.8)}
.rj-qr small{display:block;font-size:14px;font-weight:800;margin-top:6px}
.rj-statut{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 8px;font-size:14px;color:#52647A;font-weight:700}
.rj-statut b{background:#FFF1E8;border:1px solid #F8D3BC;color:#9A3412;border-radius:99px;padding:4px 14px;font-size:14px;font-weight:800}
.rj-att{flex-basis:100%;font-size:13px}
.rj-virement{width:100%;text-align:left;font-size:13px;line-height:1.5}
.rj-virement summary{min-height:44px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#C2410C;cursor:pointer}
.rj-onglets{display:flex;gap:6px;flex-wrap:wrap}
.rj-onglet{min-height:44px;padding:0 14px;border-radius:99px;border:1.5px solid #DCE3EC;background:#fff;font:inherit;font-weight:800;font-size:14px;color:#1B3A5C;cursor:pointer}
.rj-onglet.on{border-color:#C2410C;background:#FFF1E8;color:#C2410C}
.rj-f{display:flex;flex-direction:column;gap:4px}
.rj-f>span{font-size:13px;font-weight:800;color:#52647A}
.rj-in{width:100%;background:#fff;border:1.5px solid #DCE3EC;border-radius:12px;padding:11px 12px;font:inherit;font-size:16px;color:#1B3A5C}
.rj-in:focus{outline:none;border-color:#C2410C}
textarea.rj-in{resize:none;min-height:66px;line-height:1.35}
.rj-qte{display:flex;align-items:center;gap:14px}
.rj-qte button{width:44px;height:44px;border-radius:50%;border:1.5px solid #DCE3EC;background:#fff;font:inherit;font-weight:900;font-size:20px;color:#1B3A5C;cursor:pointer}
.rj-qte button:disabled{opacity:.4;cursor:default}
.rj-qte strong{font-size:22px;min-width:30px;text-align:center}
.rj-ajout{min-height:44px;border:1.5px dashed #F3B48E;border-radius:14px;background:#fff;font:inherit;font-weight:800;font-size:14.5px;color:#C2410C;cursor:pointer}
.rj-billets{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.rj-billets::-webkit-scrollbar{display:none}
.rj-billet{flex:0 0 100%;min-width:0;scroll-snap-align:start;display:flex;flex-direction:column;gap:8px}
.rj-stock{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #DCE3EC;border-radius:14px;padding:8px 14px;font-size:14px;font-weight:700;color:#52647A}
.rj-stock b{font-size:20px;color:#1B3A5C;margin-right:6px}
.rj-reduit{width:100%;height:var(--h);overflow:hidden}
.rj-reduit.rj-defile{height:var(--hv);overflow-y:auto;overscroll-behavior:contain;border-radius:14px}
.rj-taille{height:var(--h);overflow:hidden;display:flex;justify-content:center}
.rj-taille>div{width:390px;flex:none;transform:scale(var(--k));transform-origin:top center}
@media (prefers-reduced-motion:reduce){.rj *{animation:none!important;transition:none!important}}
`

export const PC_CSS = `.nop-carte{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;text-align:center;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
  .nop-carte:hover{transform:translateY(-4px);box-shadow:0 16px 34px rgba(28,16,36,.12);border-color:var(--acc)}
  .nop-carte .nop-filet{position:absolute;top:0;left:0;right:0;height:3px;background:var(--acc)}
  .nop-carte .nop-halo{width:72px;height:72px;border-radius:999px;background:var(--acc-tint);color:var(--acc);display:flex;align-items:center;justify-content:center;margin-bottom:18px;transition:background .18s ease,color .18s ease}
  .nop-carte:hover .nop-halo{background:var(--acc);color:#fff}
  .nop-carte .nop-cta{margin-top:20px;padding:10px 22px;border-radius:999px;background:var(--acc-tint);color:var(--acc);font-weight:800;font-size:13.5px;display:inline-flex;align-items:center;gap:6px;transition:background .18s ease,color .18s ease}
  .nop-carte .nop-spacer{flex:1}
  .nop-carte:hover .nop-cta{background:var(--acc);color:#fff}
  .nop-carte .nop-fleche{transition:transform .18s ease}
  .nop-carte:hover .nop-fleche{transform:translateX(3px)}
  .nop-carte.nop-actif{border-color:var(--acc);background:var(--acc-tint)}
  .pc-steps{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .pc-step{padding:8px 14px;min-height:44px;border-radius:99px;font-size:12.5px;font-weight:800;color:${C.attenue};background:#fff;border:1.5px solid ${C.bordure};display:inline-flex;align-items:center;gap:6px;font-family:inherit;white-space:nowrap}
  .pc-step .n{width:20px;height:20px;border-radius:50%;background:${C.bordure};color:#fff;font-size:12px;display:inline-flex;align-items:center;justify-content:center}
  .pc-step.active{background:${C.accent};border-color:${C.accent};color:#fff}
  .pc-step.active .n{background:rgba(255,255,255,.3)}
  .pc-step.done{color:#15803D;cursor:pointer}
  .pc-step.done .n{background:#15803D}
  .pc-grille{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:26px;align-items:start}
  @media (max-width:1020px){.pc-grille{grid-template-columns:minmax(0,1fr)}}
  .pc-qr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  /* Mobile : QR en carrousel horizontal (un QR par écran, glisser), pas en colonne à faire défiler. */
  @media (max-width:720px){.pc-qr{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;scrollbar-width:none}.pc-qr::-webkit-scrollbar{display:none}.pc-qr > .pc-qr-tuile{flex:0 0 86%;scroll-snap-align:center}}
  .pc-apercu-fin{display:none}
  .pc-grille.pc-grille-fin{grid-template-columns:minmax(0,760px)}
  .pc-qr-tuile{background:#fff;border:1.5px solid ${C.bordure};border-radius:16px;padding:16px;text-align:center}
  .pc-aide{display:flex;align-items:center;gap:14px;background:#fff;border:1.5px solid ${C.bordure};border-radius:16px;padding:16px 18px;margin-top:22px;flex-wrap:wrap}
  .pc-aide .ico{width:42px;height:42px;border-radius:12px;background:rgba(14,165,233,.1);color:#0EA5E9;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .pc-aide .btns{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
  .pc-aide .ab{padding:10px 16px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;border-radius:50px;font-size:13px;font-weight:800;text-decoration:none;font-family:inherit;border:none;cursor:pointer}
  .pc-aide .ab.appel{background:#dcfce7;color:#15803D}
  .pc-aide .ab.msg{background:#3B5CC4;color:#fff}
  .pc-ligne-pro{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:1.5px solid ${C.bordure};border-radius:14px;padding:11px 14px;margin-bottom:8px;cursor:pointer;font-family:inherit;color:${C.texte}}
  .pc-ligne-pro.sel{border-color:${ACCENT_SUPER};background:${ACCENT_SUPER}10}`

/** Pastilles d etapes numerotees de la maquette. */
export function PastillesEtapes({ etapes, courante, onAller }: { etapes: string[]; courante: number; onAller?: (i: number) => void }) {
  return (
    <div className="pc-steps">
      {etapes.map((e, i) => {
        const etat = i === courante ? ' active' : i < courante ? ' done' : ''
        return (
          <button key={e} type="button" className={`pc-step${etat}`} disabled={i >= courante || !onAller} onClick={() => onAller?.(i)}>
            <span className="n">{i < courante ? <Ico k="check" size={10} /> : i + 1}</span>{e}
          </button>
        )
      })}
    </div>
  )
}

/** Bloc « Besoin d'aide ? » de la maquette — seuls contacts reels du fichier. */
export function BlocAide() {
  return (
    <div className="pc-aide">
      <span className="ico"><Ico k="phone" size={20} /></span>
      <span><b style={{ display: 'block', fontSize: 13.5 }}>Besoin d’aide ?</b><span style={{ fontSize: 12, ...MUTED }}>Un conseiller Flowin vous répond directement</span></span>
      <span className="btns">
        <a className="ab msg" href={`mailto:${MAIL_FLOWIN}`}>Message</a>
        <a className="ab appel" href={`tel:${TEL_FLOWIN.replace(/\s/g, '')}`}>Appeler le {TEL_FLOWIN}</a>
      </span>
    </div>
  )
}

/** Delai annonce apres une demande de rattachement -- le MEME partout
 *  (RejoindreClient, ecran final, encart coordonnees). */
const DELAI_VALIDATION = 'sous 24–48 h'

export default function ParcoursCreation({ mode = 'pro', pro, banques, supers, packs, typeInitial, seInitial, prefill, prosCatalogue = [], onChangerPro, droits = DROITS_DEFAUT, reprise = false }: {
  mode?: ModeParcours
  /** Droits donnes par le Super Admin (sql/06-droits-pro.sql). Sans effet en mode SA. */
  droits?: DroitsPro
  /** Le pro concerne. Peut etre absent seulement pour un super event cree par le SA. */
  pro: ProNouvelle | null
  banques: Banque[]
  supers: SuperOuvert[]
  packs: PackParticipation[]
  typeInitial?: TypeOp | null
  seInitial?: string | null
  prefill?: { nom?: string; dateD?: string; dateF?: string; module?: string }
  /** CRM pro : participants d un super event (SA). */
  prosCatalogue?: ProCatalogue[]
  /** SA : revenir au choix du pro. */
  onChangerPro?: () => void
  /** Visiteur de retour apres connexion / creation de compte : on restaure sa saisie et on l'amene a l'envoi. */
  reprise?: boolean
}) {
  const sa = mode === 'sa'
  const visiteur = mode === 'visiteur'
  /* Visiteur : si une session pro existe deja (connecte, ou compte tout juste cree), c'est elle qui envoie la demande. */
  const [proSession, setProSession] = useState<ProNouvelle | null>(null)
  const [sessionVerifiee, setSessionVerifiee] = useState(!visiteur)
  const p = pro ?? proSession ?? PRO_VIDE
  /* Interface a carte et « mode autonome » : Super Admin, ou pro DEJA valide par Flowin. Les autres naviguent, mais envoient une demande. */
  const autonome = sa || (!visiteur && (!PAIEMENT_ACTIF || p.statut !== 'en_attente'))
  const [type, setType] = useState<TypeOp | null>(typeInitial ?? null)
  const [etape, setEtape] = useState(typeInitial && typeInitial !== 'demande' ? 1 : 0)
  const estSuper = type === 'super'
  const rejoindre = type === 'rejoindre'
  /* Super event en deux phases (Romain, 19/11) : écran « Les phases » apres les lots.
     Visible quand la colonne se_lots.phase existe (sql/2026-11-19-super-event-phases.sql)
     ou en demo ; sinon une seule phase, parcours inchange. */
  const [phasesDispo, setPhasesDispo] = useState(false)
  useEffect(() => {
    if (estDemo()) { setPhasesDispo(true); return }
    colonnePhasePresente().then(setPhasesDispo).catch(() => setPhasesDispo(false))
  }, [])
  const avecPhases = estSuper && phasesDispo
  const ETAPE_PHASES = 4
  const ETAPE_PROS = avecPhases ? 5 : 4
  const FIN = estSuper ? (avecPhases ? 6 : 5) : 4
  const [debutJeu, setDebutJeu] = useState<string>(() => aujourdhui())
  const [phaseLot, setPhaseLot] = useState<Record<string, Phase>>({})

  /* 1. L'animation / le super event */
  const [nom, setNom] = useState(prefill?.nom ?? '')
  const [dateD, setDateD] = useState(prefill?.dateD ?? '')
  const [dateF, setDateF] = useState(prefill?.dateF ?? '')
  const [seId, setSeId] = useState(seInitial ?? '')
  const [persona, setPersona] = useState<'commerce' | 'annonceur'>('commerce')
  const [nomCommerce, setNomCommerce] = useState(p.nom ?? '')
  const [categorie, setCategorie] = useState('')
  const [categorieAutre, setCategorieAutre] = useState('')
  const [adresse, setAdresse] = useState(p.adresse ?? '')
  const [cp, setCp] = useState(p.code_postal ?? '')
  const [ville, setVille] = useState(p.ville ?? '')
  const [logoUrl, setLogoUrl] = useState('')
  const [uploadEnCours, setUploadEnCours] = useState(false)
  const [uploadErreur, setUploadErreur] = useState('')
  const se = supers.find(s => s.id === seId) ?? null
  /* LOT 3-2 : « Rejoindre » en 3 ecrans d'une hauteur (Station, Pack, Envoi) pour le pro et le visiteur. Le SA garde son parcours. */
  const rejoindre3 = rejoindre && !sa
  const [demo, setDemo] = useState(false)
  useEffect(() => { setDemo(estDemo()) }, [])
  const [stationGeo, setStationGeo] = useState<{ lat: number; lng: number } | null>(null)
  /* VISITEUR : coordonnees saisies a la fin (2e chemin d'inscription). Vide = on reprend nom / ville deja saisis plus haut. */
  const [coNom, setCoNom] = useState('')
  const [coSecteur, setCoSecteur] = useState('')
  const [coSecteurAutre, setCoSecteurAutre] = useState('')
  const [coContact, setCoContact] = useState('')
  const [coEmail, setCoEmail] = useState('')
  const [coTel, setCoTel] = useState('')
  const [coVille, setCoVille] = useState('')
  const [coMdp, setCoMdp] = useState('')
  const [coMdp2, setCoMdp2] = useState('')
  const compteCree = useRef<{ email: string; id: string } | null>(null)
  const [attenteEmail, setAttenteEmail] = useState(false)
  const coNomEff = coNom || nomCommerce
  const coVilleEff = coVille || ville
  const coSecteurEff = coSecteur || (categorie === SECTEUR_AUTRE ? SECTEUR_AUTRE : persona === 'commerce' ? 'Commerce & Négoce' : '')
  const coSecteurAutreEff = coSecteurAutre || (categorie === SECTEUR_AUTRE ? categorieAutre : '')
  const coordonneesKo: string | null =
    !coNomEff.trim() ? 'Indiquez le nom de votre structure.'
    : !coSecteurEff ? 'Choisissez votre secteur.'
    : coSecteurEff === SECTEUR_AUTRE && nettoyerPrecision(coSecteurAutreEff).length < 3 ? 'Précisez votre activité.'
    : !coContact.trim() ? 'Indiquez le nom du contact.'
    : !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(coEmail.trim()) ? 'Indiquez un email valide.'
    : !coTel.trim() ? 'Indiquez un téléphone.'
    : !coVilleEff.trim() ? 'Indiquez la ville.'
    : coMdp.length < 8 ? 'Choisissez un mot de passe d’au moins 8 caractères.'
    : coMdp !== coMdp2 ? 'Les deux mots de passe ne sont pas identiques.' : null

  /* 2. Jeu */
  const [module_, setModule] = useState<string | null>(prefill?.module && JEUX.some(j => j.m === prefill.module) && !(typeInitial === 'super' && prefill.module === 'spin') ? prefill.module : null)
  const [cfgJeu, setCfgJeu] = useState<Record<string, unknown>>({})
  const [banqueId, setBanqueId] = useState<string | null>(null)
  /* Masters de jeux (31/10) : presentation de reference + personnalisation, et
     obligation d achat au choix du commerce (lib/masters, PersoMaster). */
  const [master, setMaster] = useState<EtatMaster>(MASTER_VIDE)
  const [achat, setAchat] = useState<{ obligatoire: boolean; montantMin: string }>({ obligatoire: false, montantMin: '' })
  const cfgPresentation = useMemo<Record<string, unknown>>(() => (estSuper || rejoindre) ? {} : {
    ...cfgMaster(module_, master),
    achat: { obligatoire: achat.obligatoire, montantMin: achat.obligatoire ? achat.montantMin.trim() : '' },
  }, [estSuper, rejoindre, module_, master, achat])
  const [bonusIds, setBonusIds] = useState<string[]>([])
  const [voieFlowin, setVoieFlowin] = useState(false)
  const [theme, setTheme] = useState('')
  const [contactNom, setContactNom] = useState(p.contact ?? '')
  const [contactTel, setContactTel] = useState(p.tel ?? '')
  const [contactEmail, setContactEmail] = useState(p.email ?? '')
  const [demandeFlowin, setDemandeFlowin] = useState<'' | 'ok' | 'echec'>('')
  const [panneauSuggestions, setPanneauSuggestions] = useState(false)
  const [suggestions, setSuggestions] = useState<QuestionQuiz[]>(() => suggestionsExemples())
  const [banqueSuggeree, setBanqueSuggeree] = useState<Banque | null>(null)
  const [validationSuggestions, setValidationSuggestions] = useState<'' | 'enregistrement' | 'ok' | 'echec'>('')
  const jeu = JEUX.find(j => j.m === module_)
  /* Apercu d'un super event : son jeu. « nds2026 » est le parcours des Nuits du Sud : il ne doit PAS servir d'apercu aux autres
     operations (les Fetes du haut et moyen pays montraient le visuel Nuits du Sud) -> jeu Quiz + bonus du gabarit. */
  const moduleActif = rejoindre
    ? ((se?.module === 'nds2026' && se.id !== 'se-nds-2026') || !se?.module ? GABARIT_MODULE : se.module)
    : module_

  /* 3. Lots */
  /* Rejoindre (maquette 10/12) : 1 lot identique par defaut, sans valeur en euros (aucun prix dans ce parcours). */
  const [lots, setLots] = useState<Lot[]>(() => [typeInitial === 'rejoindre' ? { ...lotVide(), quantite: 1 } : lotVide()])
  const [lotCourant, setLotCourant] = useState(0)
  const [modeInstant, setModeInstant] = useState<'aleatoire' | 'tousLesX'>('aleatoire')
  const [probabilite, setProbabilite] = useState(15)
  const [everyX, setEveryX] = useState(10)
  const [lotsExistants, setLotsExistants] = useState<{ nom: string; valeur: number; conditions: string }[]>([])
  const [logoCommerce, setLogoCommerce] = useState<string | null>(null)

  /* Tirage (animation) : manuel ou automatique, liste des gagnants publiee ou non. */
  const [tirage, setTirage] = useState<ConfigTirage>({ mode: 'manuel', date: '', publier: false, notifierPerdants: true })

  /* 4. Participants (super event, SA) */
  const [participants, setParticipants] = useState<string[]>(pro?.id ? [pro.id] : [])
  const [recherchePro, setRecherchePro] = useState('')

  /* Diffusion */
  const [diffPhysique, setDiffPhysique] = useState(true)
  const [diffDigital, setDiffDigital] = useState(true)
  const diffQr = false /* remplace par les QR traces crees ci-dessous (lot QR) */
  const [qrBrouillons, setQrBrouillons] = useState<{ nom: string; support: string; type: TypeQr }[]>([])
  const [offre, setOffre] = useState('')
  const [offreAnim, setOffreAnim] = useState<CleOffreAnimation>('lancement')
  /* Options de la commande (Lot A) : quiz rediges par Flowin, customisation totale sur demande */
  const [optQuizFlowin, setOptQuizFlowin] = useState(false)
  const [optCustom, setOptCustom] = useState(false)
  /* Pro (pas SA) qui publie une animation : commande + paiement avant la mise en ligne */
  const avecCommande = !sa && !rejoindre && !estSuper
  /* Paiement en attente pendant les tests (lib/reglement PAIEMENT_ACTIF) : publication directe, sans bon de commande. */
  const commande = avecCommande && PAIEMENT_ACTIF
  /* Logo obligatoire avant publication (Romain, 10/11/2026) : billets gagnants et jeu à ses couleurs. */
  /* 10/11/2026 (Romain, dernière décision) : le logo n'est PLUS bloquant ; le billet montre le nom du commerce tant qu'il n'y a pas de logo. */
  const logoManquant = false
  /* Tarifs : grille a cocher (3 packs de nds-partenaire.html), pour PRESELECTIONNER la demande. Aucun prix invente, rien n'est facture. */
  const [packChoisi, setPackChoisi] = useState<string | null>(null)
  const packsSE = packsPourSuperEvent(se)
  void packs
  /* LOT 3-2 : un seul super event ouvert = choisi d'office ; categorie reprise du profil.
     10/12 : plus d'ecran Pack ni de prix dans « Rejoindre » (maquette ecrans 4 et 5) : editeur de lot, puis billets. */
  useEffect(() => { if (rejoindre3 && !seId && supers.length === 1) setSeId(supers[0].id) }, [rejoindre3, seId, supers])
  useEffect(() => {
    if (!rejoindre3 || !p.id) return
    const tags = (p as unknown as { tags?: string[] | null }).tags
    const act = lireActivite(tags)
    const sect = p.secteur ?? ''
    setCategorie(v => v || act || sect)
    if (!act && sect === SECTEUR_AUTRE) setCategorieAutre(v => v || lireSecteurAutre(tags))
  }, [rejoindre3, p.id, p.secteur, p])
  useEffect(() => {
    if (!rejoindre3 || demo || !se || se.lat == null || !ville.trim()) { setStationGeo(null); return }
    let fini = false
    const t = setTimeout(() => { geocoderAdresse(adresse.trim() || null, cp.trim() || null, ville.trim()).then(g => { if (!fini) setStationGeo(g) }).catch(() => {}) }, 400)
    return () => { fini = true; clearTimeout(t) }
  }, [rejoindre3, demo, se, adresse, cp, ville])

  /* Proposition de super event a Flowin (pro) */
  const [dNom, setDNom] = useState('')
  const [dDates, setDDates] = useState('')
  const [dDescription, setDDescription] = useState('')

  const [envoi, setEnvoi] = useState<'' | 'envoi' | 'echec'>('')
  /* Le motif de blocage de l ecran final ne s affiche qu apres un clic. */
  const [tenteFin, setTenteFin] = useState(false)
  /* Publication en carrousel (10/11/2026, Romain) : un écran par idée (diffusion, QR, offre, option, récapitulatif). */
  const [ecranFin, setEcranFin] = useState(0)
  const [ecranFait, setEcranFait] = useState(0)
  const glisserFin = useGlisser(sens => setEcranFin(k => Math.max(0, k + sens)))
  const [tenteEtape, setTenteEtape] = useState<Record<string, boolean>>({})
  const [erreur, setErreur] = useState('')
  const [fait, setFait] = useState<{ eventId: string | null; superId: string | null; info?: string; cfg?: unknown; active?: boolean } | null>(null)

  useEffect(() => {
    if (!p.id) return
    (async () => {
      const { data: evs } = await supabase.from('events').select('id').eq('pro_id', p.id)
      const ids = ((evs ?? []) as { id: string }[]).map(e => e.id)
      if (ids.length) {
        const { data } = await supabase.from('lots').select('titre,nom,valeur,valeur_euros,conditions').in('event_id', ids)
        const vus = new Set<string>()
        const l: { nom: string; valeur: number; conditions: string }[] = []
        ;((data ?? []) as { titre: string | null; nom: string | null; valeur: number | null; valeur_euros: number | null; conditions: string | null }[])
          .forEach(x => {
            const n = (x.titre || x.nom || '').trim()
            if (!n || vus.has(n.toLowerCase())) return
            vus.add(n.toLowerCase())
            l.push({ nom: n, valeur: Number(x.valeur_euros ?? x.valeur) || 0, conditions: x.conditions ?? '' })
          })
        setLotsExistants(l)
      }
      if (p.partenaire_id) {
        const { data } = await supabase.from('partenaires').select('image_url').eq('id', p.partenaire_id).maybeSingle()
        const urlLogo = ((data as { image_url: string | null } | null)?.image_url) ?? null
        setLogoCommerce(urlLogo)
        /* Audit 10/11 (6a) : le logo du profil commerce pre-remplit le master du jeu (modifiable ensuite). */
        if (urlLogo) setMaster(m => (m.perso.commerce && m.perso.commerce.logoUrl) ? m : { ...m, perso: { ...m.perso, commerce: { ...(m.perso.commerce || {}), logoUrl: urlLogo } } })
      }
    })()
  }, [p.id, p.partenaire_id])

  /* VISITEUR : y a-t-il deja une session pro (connecte, ou compte tout juste cree) ? Sinon, l'envoi proposera de creer un compte. */
  useEffect(() => {
    if (!visiteur) return
    let fini = false
    ;(async () => {
      try {
        const { data: s } = await supabase.auth.getSession()
        const uid = s.session?.user?.id
        if (uid) {
          const { data } = await supabase.from('pros').select('*').eq('auth_id', uid).limit(1)
          const pr = ((data ?? [])[0] ?? null) as ProNouvelle | null
          if (pr && !fini) {
            setProSession(pr)
            setNomCommerce(v => v || pr.nom || ''); setAdresse(v => v || pr.adresse || ''); setCp(v => v || pr.code_postal || ''); setVille(v => v || pr.ville || '')
            setContactNom(pr.contact ?? ''); setContactTel(pr.tel ?? ''); setContactEmail(pr.email ?? '')
          }
        }
      } catch { /* pas de session : le visiteur parcourt, puis cree son compte au moment d'envoyer */ }
      if (!fini) setSessionVerifiee(true)
    })()
    return () => { fini = true }
  }, [visiteur])

  /* VISITEUR : la saisie est gardee sur l'appareil pendant la creation de compte / la connexion, puis restauree au retour (?reprise=1). */
  const CLE_BROUILLON = 'flowin.rejoindre.brouillon.v1'
  function sauverBrouillon() {
    try {
      window.localStorage.setItem(CLE_BROUILLON, JSON.stringify({ seId, persona, nomCommerce, categorie, categorieAutre, adresse, cp, ville, dateD, dateF, lots, offre, packChoisi, diffPhysique, diffDigital, coNom, coSecteur, coSecteurAutre, coContact, coEmail, coTel, coVille }))
    } catch { /* navigation privee : le visiteur ressaisira */ }
  }
  useEffect(() => {
    if (!visiteur || !reprise) return
    try {
      const t = window.localStorage.getItem(CLE_BROUILLON); if (!t) return
      const b = JSON.parse(t) as Record<string, unknown>
      if (typeof b.seId === 'string') setSeId(b.seId)
      if (b.persona === 'commerce' || b.persona === 'annonceur') setPersona(b.persona)
      if (typeof b.nomCommerce === 'string') setNomCommerce(b.nomCommerce)
      if (typeof b.categorie === 'string') setCategorie(b.categorie)
      if (typeof b.categorieAutre === 'string') setCategorieAutre(b.categorieAutre)
      if (typeof b.adresse === 'string') setAdresse(b.adresse)
      if (typeof b.cp === 'string') setCp(b.cp)
      if (typeof b.ville === 'string') setVille(b.ville)
      if (typeof b.dateD === 'string') setDateD(b.dateD)
      if (typeof b.dateF === 'string') setDateF(b.dateF)
      if (Array.isArray(b.lots) && b.lots.length) setLots(b.lots as Lot[])
      if (typeof b.offre === 'string') setOffre(b.offre)
      if (typeof b.packChoisi === 'string') setPackChoisi(b.packChoisi)
      if (typeof b.diffPhysique === 'boolean') setDiffPhysique(b.diffPhysique)
      if (typeof b.diffDigital === 'boolean') setDiffDigital(b.diffDigital)
      if (typeof b.coNom === 'string') setCoNom(b.coNom)
      if (typeof b.coSecteur === 'string') setCoSecteur(b.coSecteur)
      if (typeof b.coSecteurAutre === 'string') setCoSecteurAutre(b.coSecteurAutre)
      if (typeof b.coContact === 'string') setCoContact(b.coContact)
      if (typeof b.coEmail === 'string') setCoEmail(b.coEmail)
      if (typeof b.coTel === 'string') setCoTel(b.coTel)
      if (typeof b.coVille === 'string') setCoVille(b.coVille)
      /* Rejoindre (pro / visiteur) : retour sur l'ecran Billets, ou se trouve l'envoi. */
      setEtape(rejoindre ? (sa ? 2 : 3) : FIN)
    } catch { /* brouillon illisible : on repart de zero */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiteur, reprise])

  /* Rejoindre : le super event choisi donne le jeu et la periode par defaut. */
  useEffect(() => {
    if (!rejoindre || !se) return
    if (!dateD && se.date_d) setDateD(se.date_d)
    if (!dateF && se.date_f) setDateF(se.date_f)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seId, rejoindre])

  /* ── Regles de passage ─────────────────────────────────────────────── */
  const sansLots = rejoindre && persona === 'annonceur'
  const lotsNommes = lots.filter(l => l.nom.trim())
  /* Le choix du tirage ne concerne qu une animation autonome qui a au moins un
     lot au tirage au sort (super event : tirage pilote par Flowin). */
  const aUnTirage = !estSuper && !rejoindre && module_ !== 'spin' && lotsNommes.some(l => l.type === 'tirage')
  /* QR traces : des qu un event est cree (animation, ou station rattachee par le SA). */
  const qrPossibles = !estSuper && (!rejoindre || sa)
  const segmentsOk = ((cfgJeu.spinSegments as { label?: string }[]) ?? []).filter(x => (x.label ?? '').trim()).length >= 2
  const itemsOk = ((cfgJeu.voteItems as { nom?: string }[]) ?? []).filter(x => (x.nom ?? '').trim()).length >= 2
  const bloque: Record<number, string | null> = {
    1: rejoindre3
      ? (!seId ? 'Choisissez le super event.'
        : !demo && !nomCommerce.trim() ? 'Complétez votre profil : le nom de votre commerce.'
        : !demo && !ville.trim() ? 'Complétez votre profil : la ville.' : null)
      : rejoindre
      ? (!seId ? 'Choisissez le super event.'
        : !nomCommerce.trim() ? 'Indiquez le nom.'
        : !categorie ? 'Choisissez la catégorie.'
        : categorie === SECTEUR_AUTRE && nettoyerPrecision(categorieAutre).length < 3 ? 'Précisez votre activité.'
        : persona === 'commerce' && !adresse.trim() ? 'Indiquez l’adresse.'
        : !ville.trim() ? 'Indiquez la ville.' : null)
      : (!nom.trim() ? (estSuper ? 'Donnez un nom au super event.' : 'Donnez un nom à l’animation.')
        : estSuper && !dateD ? 'Indiquez la date de début.'
        : dateD && dateF && dateF < dateD ? 'La fin précède le début.' : null),
    2: rejoindre ? null
      : !module_ ? 'Choisissez un jeu.'
      : jeu?.banque && !banqueId && demandeFlowin !== 'ok' ? 'Choisissez une banque de questions, ou demandez-la à Flowin.'
      : module_ === 'spin' && !segmentsOk ? 'Ajoutez au moins deux segments.'
      : module_ === 'vote' && !itemsOk ? 'Ajoutez au moins deux éléments.' : null,
    3: sansLots ? null : !lotsNommes.length ? 'Ajoutez au moins un lot.' : aUnTirage ? erreurTirage(tirage) : null,
    [ETAPE_PROS]: null,
    ...(avecPhases ? { [ETAPE_PHASES]: debutJeu && dateD && debutJeu >= dateD ? 'Le jeu doit commencer avant l’événement.' : null } : {}),
    [FIN]: rejoindre && visiteur && !proSession ? coordonneesKo : null,
  }

  function aller(n: number) {
    if (n === 3 && module_ === 'spin') {
      /* Roue : un segment gagnant = un lot du meme nom. */
      const gagnants = ((cfgJeu.spinSegments as { label?: string; perdant?: boolean }[]) ?? []).filter(x => !x.perdant && (x.label ?? '').trim())
      setLots(ls => {
        const base = ls.filter(l => l.nom.trim())
        const noms = new Set(base.map(l => l.nom.trim().toLowerCase()))
        const ajout = gagnants.filter(g => !noms.has(g.label!.trim().toLowerCase())).map(g => ({ ...lotVide('instantane'), nom: g.label!.trim() }))
        const r = base.concat(ajout)
        return r.length ? r : ls
      })
    }
    if (n === 3 && sansLots) n = FIN
    setEtape(n)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const precedent = () => aller(etape === FIN && sansLots ? 2 : Math.max(etape - 1, 0))

  const majLot = (id: string, champ: keyof Lot, v: string | number) => setLots(ls => ls.map(l => (l.id === id ? { ...l, [champ]: v } : l)))

  const majSuggestion = (i: number, patch: Partial<QuestionQuiz>) => setSuggestions(qs => qs.map((q, qi) => (qi === i ? { ...q, ...patch } : q)))
  const majOptionSuggestion = (i: number, oi: number, v: string) => setSuggestions(qs => qs.map((q, qi) => (qi === i ? { ...q, options: q.options.map((o, oii) => (oii === oi ? v : o)) } : q)))
  const suggestionsCompletes = suggestions.every(s => s.texte.trim() && s.options.every(o => o.trim()))
  async function validerSuggestions() {
    setValidationSuggestions('enregistrement')
    const banque = banqueSuggeree ?? await creerBanque({ proId: p.id || 'flowin', nom: nom.trim() ? `Questions — ${nom.trim()}` : 'Questions suggérées', tags: ['quiz'] })
    if (!banque) { setValidationSuggestions('echec'); return }
    const ok = await enregistrerBanque(banque.id, suggestions, true)
    if (!ok) { setValidationSuggestions('echec'); return }
    setBanqueSuggeree(banque)
    setBanqueId(banque.id)
    setVoieFlowin(false)
    setValidationSuggestions('ok')
    setPanneauSuggestions(false)
  }
  const aUnInstant = !estSuper && !rejoindre && module_ !== 'spin' && lotsNommes.some(l => l.type === 'instantane')

  /* Logo du commerce, ajouté à la publication s'il manque au profil : repris dans le jeu (cfg.logoUrl) et sur le billet. */
  const [logoEnvoi, setLogoEnvoi] = useState('')
  async function onLogoCommerce(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setLogoEnvoi('envoi')
    const redim = await redimensionnerImage(fichier).catch(() => fichier)
    const res = await uploaderLogo(redim, `pros/${p.id || 'nouveau'}`)
    if ('erreur' in res) { setLogoEnvoi(res.erreur); return }
    setLogoEnvoi(''); setLogoCommerce(res.url)
    /* Même stockage que « Mon profil » (EntrepriseForm : partenaires.image_url) : le billet gagnant le reprend. */
    if (p.partenaire_id) {
      const r = await supabase.from('partenaires').update({ image_url: res.url }).eq('id', p.partenaire_id)
      if (r.error) setLogoEnvoi('Logo ajouté au jeu, mais pas encore à votre profil : réessayez depuis Mon profil.')
    }
  }
  async function onFichierLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    setUploadErreur(''); setUploadEnCours(true)
    const redim = await redimensionnerImage(fichier).catch(() => fichier)
    const res = await uploaderLogo(redim, `super-events/${slugSuperEvent(nom) || 'nouveau'}`)
    setUploadEnCours(false)
    if ('erreur' in res) { setUploadErreur(res.erreur); return }
    setLogoUrl(res.url)
  }

  /* ── Apercu ─────────────────────────────────────────────────────────── */
  const cfgContenu = useMemo(() => ({
    ...(module_ === 'spin' ? { spinSegments: cfgJeu.spinSegments ?? [] } : {}),
    ...(module_ === 'vote' ? { voteItems: cfgJeu.voteItems ?? [] } : {}),
    ...(jeu?.banque && banqueId ? { quizBanques: [banqueId] } : {}),
    ...(module_ === GABARIT_MODULE && bonusIds.length ? { bonusBanques: bonusIds } : {}),
  }), [module_, cfgJeu, jeu, banqueId, bonusIds])
  const saisie = useMemo(() => ({
    nom: rejoindre ? (nomCommerce || (estFeteHautMoyenPays(seId) ? FHMP_DEMO.nom : '')) : nom,
    lots: lotsNommes.map(l => ({ nom: l.nom, quantite: l.quantite, valeur: l.valeur, conditions: l.conditions })),
    cfg: rejoindre ? cfgApercuDemo(seId) : { ...cfgContenu, ...cfgPresentation, ...(estSuper && logoUrl.trim() ? { logoUrl: logoUrl.trim() } : !estSuper && logoCommerce ? { logoUrl: logoCommerce } : {}) },
  }), [rejoindre, nomCommerce, nom, lotsNommes, cfgContenu, cfgPresentation, estSuper, logoUrl, logoCommerce, seId])
  /* Station montree : celle du super event rejoint ; sinon la demo du module. */
  const stationApercu = rejoindre ? (se?.station ?? null) : null

  /* ── Envoi ──────────────────────────────────────────────────────────── */
  async function envoyer() {
    setEnvoi('envoi'); setErreur('')
    if (rejoindre) {
      /* Demande a Flowin : le pack coche presélectionne la demande (texte dans `offre`, colonne existante, + colonnes
         pack_souhaite / tarif_souhaite_ht si sql/13 est applique). Tarif a confirmer par Flowin : rien n'est facture. */
      let proIdEnvoi = p.id
      if (visiteur && !p.id && !demo) {
        /* 2e chemin d'inscription : le compte pro se cree ici avec les coordonnees saisies (meme mecanisme que « Ma premiere fois »). */
        if (coordonneesKo) { setEnvoi('echec'); setErreur(coordonneesKo); return }
        const fiche = {
          ...ficheProVide(), profil: '' as const, nom: coNomEff.trim(), secteur: coSecteurEff, secteurAutre: coSecteurEff === SECTEUR_AUTRE ? nettoyerPrecision(coSecteurAutreEff) : '',
          contact: coContact.trim(), email: coEmail.trim(), tel: coTel.trim(), ville: coVilleEff.trim(), adresse: adresse.trim(), codePostal: cp.trim(), motdepasse: coMdp,
          activite: categorie !== SECTEUR_AUTRE ? categorie : '',
        }
        const ins = await inscrirePro(supabase, fiche, compteCree)
        if (!ins.ok || !ins.proId) { setEnvoi('echec'); setErreur(ins.erreur ?? 'Création du compte impossible.'); return }
        proIdEnvoi = ins.proId
        if (!ins.session) setAttenteEmail(true)
      }
      const packTexte = rejoindre3 ? '' : texteDemandePack(packChoisi, packsSE)
      const ligne = {
        pro_id: proIdEnvoi, super_event_id: seId, persona,
        nom_commerce: nomCommerce.trim(), categorie: categorieAvecPrecision(categorie, categorieAutre),
        adresse: persona === 'commerce' ? adresse.trim() : null,
        code_postal: persona === 'commerce' ? (cp.trim() || null) : null, ville: ville.trim(),
        regle_jeu: persona === 'commerce' ? (se?.module || GABARIT_MODULE) : null,
        offre: [packTexte, offre.trim()].filter(Boolean).join('\n\n') || null,
        date_debut_souhaite: dateD || null, date_fin_souhaite: dateF || null,
        /* Plusieurs lots : colonne jsonb `lots` existante (un element par type de lot), lue par approuver_demande_rattachement. */
        lots: persona === 'commerce' ? lotsNommes.map(l => ({ titre: l.nom.trim(), valeur_euros: rejoindre3 ? 0 : Number(l.valeur) || 0, quantite: Math.max(1, Number(l.quantite) || 1), conditions: l.conditions.trim() })) : [],
        diffusion_physique: diffPhysique, diffusion_digital: diffDigital, diffusion_qr_tracking: diffQr,
        statut: 'en_attente',
      }
      const packExtra = rejoindre3 ? undefined : packsSE.find(x => x.cle === packChoisi)
      const extras = packExtra ? { pack_souhaite: packExtra.cle, tarif_souhaite_ht: packExtra.prixHt } : {}
      /* Sans compte, l'envoi est impossible (le bouton est bloque) ; garde-fou si l'appel arrive quand meme. */
      if (!sa) {
        /* Point GPS calculé depuis l'adresse dès l'envoi : la station apparaît sur la carte sans intervention de Flowin. */
        let coordsPro = rejoindre3 && persona === 'commerce' ? await geocoderAdresse(ligne.adresse, ligne.code_postal, ligne.ville).catch(() => null) : null
        /* Repli (recette 13/12 : station créée sans coordonnées, donc absente de la carte) : la ville seule, puis le centre du super event. */
        if (!coordsPro && rejoindre3 && persona === 'commerce') coordsPro = await geocoderAdresse(null, ligne.code_postal, ligne.ville).catch(() => null)
        if (!coordsPro && rejoindre3 && persona === 'commerce' && se && se.lat != null && se.lng != null) coordsPro = { lat: Number(se.lat), lng: Number(se.lng) } as typeof coordsPro
        let { error } = await supabase.from('demandes_rattachement_super_event').insert({ ...ligne, ...extras, ...(coordsPro ? { lat: coordsPro.lat, lng: coordsPro.lng } : {}) })
        /* sql/13 pas encore applique : colonnes inconnues -> meme demande sans elles (le pack reste dans `offre`). */
        if (error && Object.keys(extras).length && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message))) {
          ;({ error } = await supabase.from('demandes_rattachement_super_event').insert(ligne))
        }
        if (error) { setEnvoi('echec'); setErreur(messageFr(error)); return }
        try { window.localStorage.removeItem(CLE_BROUILLON) } catch { /* rien */ }
        /* 13/12 (Romain) : version pilote, pas de validation par Flowin. Le pro active sa station tout de suite
           (sql/2026-12-13-rejoindre-sans-validation.sql). Fonction absente ou refus : on garde la demande en attente. */
        if (rejoindre3 && persona === 'commerce' && !PAIEMENT_ACTIF) {
          try {
            const { data: d } = await supabase.rpc('rejoindre_super_event_direct', { p_pro: proIdEnvoi, p_se: seId })
            const r = (d ?? {}) as { ok?: boolean; event_id?: string | null }
            if (r.ok && r.event_id) {
              const infoQr = await enregistrerQr(r.event_id)
              setFait({ eventId: r.event_id, superId: seId, info: infoQr || undefined, active: true }); setEnvoi('')
              return
            }
          } catch { /* repli : demande en attente */ }
        }
        setFait({ eventId: null, superId: seId }); setEnvoi('')
        return
      }
      /* SA : rattachement direct. La demande est creee puis approuvee par la
         MEME fonction que l ecran Demandes de participation (station, jeu du
         super event, lots) -- un seul chemin de creation de station. */
      const coords = persona === 'commerce' ? await geocoderAdresse(ligne.adresse, ligne.code_postal, ligne.ville).catch(() => null) : null
      const { data: ins, error: eIns } = await supabasePublic.from('demandes_rattachement_super_event')
        .insert({ ...ligne, ...(coords ? { lat: coords.lat, lng: coords.lng } : {}) }).select('id').single()
      if (eIns || !ins) { setEnvoi('echec'); setErreur(eIns ? messageFr(eIns) : 'Votre demande n’a pas pu être enregistrée.'); return }
      const { data, error } = await supabasePublic.rpc('approuver_demande_rattachement', { p_id: (ins as { id: number }).id })
      const r = (data ?? {}) as { ok?: boolean; erreur?: string; event_id?: string | null }
      if (error || !r.ok) {
        setEnvoi('echec')
        setErreur(`la demande est enregistrée mais le rattachement n’a pas abouti (${error ? messageFr(error) : r.erreur ?? 'erreur inconnue'}) : elle reste dans « Demandes de participation »`)
        return
      }
      const infoQr = r.event_id ? await enregistrerQr(r.event_id) : ''
      setFait({ eventId: r.event_id ?? null, superId: seId, info: infoQr || undefined }); setEnvoi('')
      return
    }

    if (estSuper) {
      /* Super Event = toujours tirage au sort (Romain, 19/11) : jamais la roue (gain immediat). */
      if (module_ === 'spin') { setEnvoi('echec'); setErreur('Un super event se joue en tirage au sort : choisissez un autre jeu.'); return }
      const id = slugSuperEvent(nom)
      const cat = new Map(prosCatalogue.map(x => [x.id, x]))
      const r = await creerSuperEvent({
        id, nom: nom.trim(), dateD: dateD || null, dateF: dateF || null, description: null,
        geofenceM: null, tirageGlobal: true, logoUrl: logoUrl.trim() || null,
        module: module_ as string,
        cfgJeu: avecPhases && debutJeu && dateD && debutJeu < dateD ? { ...cfgContenu, phases: { debutJeu } } : cfgContenu,
        proCreateur: sa ? null : (p.id || null),
        pros: participants.map(pid => ({ pro_id: pid, nom: cat.get(pid)?.nom ?? (pid === p.id ? p.nom ?? pid : pid) })),
      })
      if (!r.ok) { setEnvoi('echec'); setErreur(r.erreur ?? ''); return }
      /* Lots du super event (client avec session pro : se_lots est en ecriture SA ou pro proprietaire). Lots du grand tirage (se_lots, lu par le tirage
         global et les pages /se). Une ligne par rang : quantite 3 = 3 rangs. */
      const lignes: { id: string; super_event_id: string; rang: number; valeur: number; libelle: string; phase?: Phase }[] = []
      const deuxPhases = avecPhases && !!debutJeu && !!dateD && debutJeu < dateD
      lotsNommes.forEach(l => {
        for (let i = 0; i < Math.max(1, Number(l.quantite) || 1); i++) {
          const rang = lignes.length + 1
          lignes.push({ id: `${id}-lot-${rang}`, super_event_id: id, rang, valeur: Number(l.valeur) || 0, libelle: l.nom.trim(),
            /* Colonne phase : seulement si le SQL du 19/11 est applique (avecPhases hors demo). */
            ...(deuxPhases ? { phase: phaseLot[l.id] ?? 'avant' } : {}) })
        }
      })
      let info = r.erreur
      if (lignes.length) {
        const { error } = await supabase.from('se_lots').insert(lignes)
        if (error) info = `Super event créé, mais ses lots n’ont pas été enregistrés — ${messageFr(error)}`
      }
      setFait({ eventId: null, superId: id, info }); setEnvoi('')
      return
    }

    const r = await creerAnimation({
      proId: p.id, module: module_ as string, nom: nom.trim(), dateD: dateD || null, dateF: dateF || null,
      banqueId: jeu?.banque ? banqueId : null,
      cfgJeu: {
        ...(module_ === GABARIT_MODULE && bonusIds.length ? { bonusBanques: bonusIds } : {}),
        ...(module_ === 'spin' ? { spinSegments: cfgJeu.spinSegments ?? [] } : {}),
        ...(module_ === 'vote' ? { voteItems: cfgJeu.voteItems ?? [] } : {}),
        ...(aUnTirage ? cfgDepuisTirage(tirage) : {}),
        ...cfgPresentation,
        /* Audit 10/11 (6a) : le logo du commerce (fiche partenaire) est repris dans le jeu (ParcoursHero lit cfg.logoUrl). */
        ...(logoCommerce ? { logoUrl: logoCommerce } : {}),
      },
      lots: lotsNommes.map(l => ({
        nom: l.nom.trim(), quantite: Number(l.quantite) || 1, valeur: Number(l.valeur) || 0,
        type: module_ === 'spin' ? 'instantane' as const : l.type,
        conditions: l.conditions.trim(),
      })),
      regleRecompense: aUnInstant ? { mode: modeInstant, everyX, probabilite } : undefined,
      diffusionPhysique: diffPhysique, diffusionDigital: diffDigital, diffusionQrTracking: diffQr,
      /* Lot A : le pro publie -> animation enregistree en attente de paiement (status 'pending'),
         mise en ligne a la declaration du virement sur le bon de commande. Le SA cree sans paiement. */
      paiement: commande ? { offre: offreAnim, quizFlowin: optQuizFlowin, customisation: optCustom } : undefined,
    })
    if (!r.ok) { setEnvoi('echec'); setErreur(r.error ?? ''); return }
    const infoQr = r.eventId ? await enregistrerQr(r.eventId) : ''
    setFait({ eventId: r.eventId, superId: null, info: infoQr || undefined }); setEnvoi('')
  }

  /* QR traces saisis a l etape Diffusion : enregistres et publies tout de
     suite. Un echec n annule pas la creation : il est signale, et le QR peut
     etre recree depuis l ecran final ou la Diffusion. */
  async function enregistrerQr(eventId: string): Promise<string> {
    const pris: string[] = []
    let ko = 0
    for (const q of qrBrouillons) {
      const res = await creerQrTrace(eventId, q, pris)
      if (res.qr) pris.push(res.qr.source_qr); else ko++
    }
    return ko ? `${ko} QR n’ont pas pu être enregistrés : recréez-les ci-dessous.` : ''
  }

  async function envoyerDemandeSuperEvent() {
    setEnvoi('envoi'); setErreur('')
    const r = await enregistrerDemandeSuperEvent({
      proId: p.id, proNom: p.nom ?? '', nom: dNom, dates: dDates, description: dDescription,
      contactNom, contactTel, contactEmail,
    })
    if (!r.ok) { setEnvoi('echec'); setErreur(r.error ?? ''); return }
    setFait({ eventId: null, superId: null }); setEnvoi('')
  }

  const q = `?pro=${encodeURIComponent(p.id)}`
  const btnSuivant = (n: number) => {
    const b = bloque[etape]
    const vu = !!b && !!tenteEtape[String(etape)]
    return (
      <div style={{ marginTop: 22 }}>
        {vu && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginBottom: 10, textAlign: 'right' }}>{b}</div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button style={BTN2} onClick={precedent}>← Précédent</button>
          <button style={{ ...BTN, opacity: vu ? 0.45 : 1 }} onClick={() => { if (b) { setTenteEtape(t => ({ ...t, [String(etape)]: true })); return } aller(n) }}>Suivant →</button>
        </div>
      </div>
    )
  }

  /* ── Ecran final ────────────────────────────────────────────────────── */
  if (fait) {
    if (type === 'demande') {
      return (
        <div style={{ maxWidth: 760 }}>
          <style dangerouslySetInnerHTML={{ __html: PC_CSS }} />
          <div style={{ ...CARD, textAlign: 'center', padding: 28 }}>
            <div style={{ width: 64, height: 64, borderRadius: 999, background: `${ACCENT_SUPER}17`, color: ACCENT_SUPER, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}><Ico k="checkCircle" size={30} /></div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>Demande envoyée à Flowin</div>
            <div style={{ fontSize: 13.5, ...MUTED, marginTop: 6, lineHeight: 1.55 }}>
              L’équipe Flowin vous recontacte pour monter « {dNom.trim()} » avec vous. Une fois le super event créé, vous le rejoignez depuis cet écran.
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
              <a style={{ ...BTN2, textDecoration: 'none' }} href={`/pro${q}`}>Mes opérations</a>
            </div>
          </div>
          <BlocAide />
        </div>
      )
    }
    if (rejoindre3) {
      /* LOT 3-2 : ecran 3/3 « Demande envoyee » : coche, QR, statut honnete, une seule action. */
      return (
        <div className="rj" data-rejoindre-resultat>
          <style dangerouslySetInnerHTML={{ __html: RJ_CSS }} />
          <BandeRejoindre etape={4} />
          <div className="rj-corps rj-centre">
            <Celebration />
            <h2 className="rj-t">{fait.active ? 'Votre station est active' : 'Demande envoyée'}</h2>
            <div className="rj-qr" data-qr-resultat>
              <QrOperation url={fait.active && fait.eventId ? `${BASE}/parcours/${se?.module || GABARIT_MODULE}?ev=${encodeURIComponent(fait.eventId)}` : `${BASE}/se/${encodeURIComponent(seId)}`} />
              <small>{fait.active ? `QR de votre station · ${se?.nom ?? 'l’opération'}` : `QR de ${se?.nom ?? 'l’opération'}`}</small>
            </div>
            <div className="rj-statut" data-statut-demande>
              <span>Statut</span><b>{fait.active ? 'Active' : statutDemande(fait.cfg)}</b>
              {!fait.active && <span className="rj-att">Votre station sera active à la validation, {DELAI_VALIDATION}</span>}
            </div>
          </div>
          <div className="rj-pied">
            <a className="rj-btn" data-suivre-demande href={p.id ? `/pro?pro=${encodeURIComponent(p.id)}` : '/pro'}>{fait.active ? 'Aller à mon espace' : 'Suivre ma demande'}</a>
          </div>
        </div>
      )
    }
    const lien = fait.eventId && moduleActif ? `${BASE}/parcours/${moduleActif}?ev=${encodeURIComponent(fait.eventId)}` : ''
    const opCle = fait.eventId ? `ev:${fait.eventId}` : null
    const nomAffiche = rejoindre ? nomCommerce.trim() : nom.trim()
    const texte = [
      'Bonjour,', '',
      `Nous sommes heureux de vous inviter à jouer à « ${nomAffiche} »${dateD ? ` (${libelleDates(dateD, dateF || null)})` : ''} !`,
      lotsNommes.length ? `À gagner : ${lotsNommes.map(l => l.nom.trim()).join(', ')}.` : '',
      lien ? `Participez ici : ${lien}` : '', '', 'À très vite !',
    ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n')
    const titreFin = rejoindre ? (sa ? 'Station créée' : 'Demande envoyée') : estSuper ? 'Super event créé' : commande ? 'Animation enregistrée' : avecCommande ? 'Votre jeu est en ligne' : 'Animation créée'
    /* Écran final d'une animation pro : carrousel (bon de commande, QR, annonce). */
    const carFait = avecCommande && !!fait.eventId
    const ecransFait = [...(commande ? ['bon'] : []), ...(lien ? ['qr', 'annonce'] : [])]
    const iFait = Math.min(ecranFait, ecransFait.length - 1)
    const montreFait = (k: string) => !carFait || ecransFait[iFait] === k
    const offreFait = OFFRES_ANIMATION.find(x => x.cle === offreAnim) || OFFRES_ANIMATION[0]
    /* Bon de commande pre-rempli : coordonnees du compte via le stockage local du site (meme cle que « Ma premiere fois »), jamais par l'adresse. */
    const ouvrirBon = () => {
      try {
        window.localStorage.setItem('flowin_am_prefill', JSON.stringify({
          raison: p.nom || '', adresse: p.adresse || '', cp: p.code_postal || '', ville: p.ville || '',
          contact: p.contact || '', email: p.email || '', tel: p.tel || '', pro_id: p.id,
          /* Bon de commande réduit aux champs utiles (Romain, 10/11/2026) : activité, lots et conditions repris du jeu configuré. */
          activite: p.secteur || '',
          lots: lotsNommes.map(l => `${l.nom.trim()}${Number(l.quantite) > 1 ? ` × ${l.quantite}` : ''}`).join(', '),
          conditions_lots: Array.from(new Set(lotsNommes.map(l => l.conditions.trim()).filter(Boolean))).join(' ; '),
        }))
      } catch { /* stockage indisponible : le bon reprend la fiche du compte connecte */ }
    }
    const urlBon = fait.eventId ? lienBonCommande({ proId: p.id, offre: offreAnim, quizFlowin: optQuizFlowin, customisation: optCustom, eventId: fait.eventId }) : ''
    const sousTitreFin = rejoindre
      ? (sa ? `${nomCommerce.trim() || p.nom || 'Le pro'} est rattaché à ${se?.nom ?? 'l’opération'} : sa station est sur la carte.`
        : `Flowin valide votre participation à ${se?.nom ?? 'l’opération'} ${DELAI_VALIDATION} : votre station apparaîtra alors sur la carte.`)
      : estSuper ? `${participants.length} pro${participants.length > 1 ? 's' : ''} participant${participants.length > 1 ? 's' : ''}, ${lotsNommes.reduce((n, l) => n + Math.max(1, Number(l.quantite) || 1), 0)} lot(s) au grand tirage.`
      /* lib/pro.ts creerAnimation : l event est enregistre et jouable tout de
         suite ; seule la DIFFUSION demandee (QR imprime, reseaux) attend Flowin
         (cfg.diffusion_demandee.statut = 'en_attente_sa'). */
      : sa ? `Animation créée pour ${p.nom ?? 'le pro'}.` : commande ? 'Elle passe en ligne dès votre virement déclaré.' : 'Vos clients peuvent jouer.'
    return (
      <div style={{ maxWidth: 820 }}>
        <style dangerouslySetInnerHTML={{ __html: PC_CSS }} />
        <div style={{ ...CARD, padding: 0, overflow: 'hidden' }}>
          {(!carFait || iFait === 0) && (
          <div style={{ background: `linear-gradient(180deg,${C.accent},${C.accentFonce})`, color: '#fff', padding: carFait ? '12px 16px' : '26px 24px', position: 'relative', textAlign: 'center' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: C.filet }} />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{titreFin}</div>
            <div style={{ fontSize: 13.5, opacity: 0.9, marginTop: 4, display: carFait && !commande ? 'none' : undefined }}>{sousTitreFin}</div>
          </div>
          )}
          <div style={{ padding: carFait ? 12 : 22 }}>
            {fait.info && <div style={{ fontSize: 13, color: '#B45309', fontWeight: 700, marginBottom: 14 }}>{fait.info}</div>}
            {rejoindre && visiteur && (
              <div data-compte-cree role="status" style={{ fontSize: 13, color: '#15803D', fontWeight: 700, marginBottom: 14, lineHeight: 1.5 }}>
                {coEmail.trim() || proSession ? 'Votre compte pro est créé.' : ''}{' '}
                {attenteEmail ? 'Confirmez votre adresse email (message envoyé), puis connectez-vous pour suivre votre demande.' : <a href="/pro" style={{ color: C.accent }}>Suivre ma demande dans mon espace pro →</a>}
              </div>
            )}
            {rejoindre && (
              <div style={{ border: `1.5px solid ${C.bordure}`, borderRadius: 18, padding: '6px 16px', marginBottom: 16, background: '#fff' }}>
                {[['Super event', se?.nom ?? '—'], ['Jeu', libelleModule(moduleActif || GABARIT_MODULE)], ['Statut', sa ? 'Station créée' : `En attente de validation (${DELAI_VALIDATION})`]].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '11px 0', borderTop: k === 'Événement' ? 'none' : `1px solid ${C.bordure}` }}>
                    <span style={{ ...MUTED, fontSize: 13 }}>{k}</span><b style={{ fontSize: 14 }}>{v}</b>
                  </div>
                ))}
              </div>
            )}
            {rejoindre && !sa && (
              <div data-virement-se style={{ border: `1.5px solid ${ACCENT_SUPER}`, borderRadius: 14, padding: '12px 14px', marginBottom: 16, background: '#fff', fontSize: 13.5, lineHeight: 1.6 }}>
                <b style={{ display: 'block', fontSize: 15 }}>Règlement par virement, après validation</b>
                {persona === 'annonceur' ? 'Sponsor' : 'Station jeu'}
.<br />
                Une fois votre participation validée par l’organisateur : bénéficiaire {REGLEMENT.titulaire} · IBAN {REGLEMENT.iban} · BIC {REGLEMENT.bic}<br />
                Référence à indiquer : <b>{referenceVirement(fait.eventId || seId, 'SE')}</b>
                <div style={{ marginTop: 10 }}><a href="/rejoindre" style={{ color: ACCENT_SUPER, fontWeight: 800 }}>Participer à un autre super event</a></div>
              </div>
            )}
            {estSuper && fait.superId && (
              <div style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>
                Les commerces le rejoignent depuis leur espace ou par ce lien :
                <div style={{ fontWeight: 800, wordBreak: 'break-all', color: C.accent }}>{BASE}/rejoindre/{fait.superId}</div>
              </div>
            )}
            {carFait && montreFait('bon') && (
              <div data-virement data-attente-paiement style={{ border: `1.5px solid ${C.accent}`, borderRadius: 14, padding: '14px 16px', marginBottom: 8, background: '#fff', fontSize: 14, lineHeight: 1.55 }}>
                <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', background: '#FEF3C7', color: '#92400E', borderRadius: 999, padding: '3px 10px', marginBottom: 8 }}>En attente de paiement</span>
                <b style={{ display: 'block', fontSize: 17 }}>Dernière étape : votre bon de commande</b>
                <div style={{ margin: '8px 0 2px' }}><b>{offreFait.nom}</b> · {offreFait.prix}</div>
                {optQuizFlowin && <div>{OPTION_QUIZ_FLOWIN.nom} · {prixOptionQuiz(offreAnim)}</div>}
                {optCustom && <div>{OPTION_CUSTOMISATION.nom} · {OPTION_CUSTOMISATION.prix.toLowerCase()}</div>}
                <div style={{ ...MUTED, fontSize: 13, marginTop: 8 }}>Il est déjà rempli. Vous le validez, vous réglez par virement : votre jeu passe en ligne.</div>
                <div style={{ marginTop: 12 }}>
                  <a data-valider-bon href={urlBon} onClick={ouvrirBon} style={{ ...BTN, textDecoration: 'none' }}>Valider mon bon de commande →</a>
                </div>
              </div>
            )}
            {lien && (
              <>
                {montreFait('qr') && <>
                <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 4, display: carFait && !commande ? 'none' : undefined }}>{commande ? 'Vos QR (actifs dès la mise en ligne)' : avecCommande ? 'Vos QR' : 'Le jeu est en ligne : vos QR tracés'}</div>
                <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 12, lineHeight: 1.5, display: carFait ? 'none' : undefined }}>
                  {carFait ? 'Un QR par support, avec ses statistiques.' : 'Même jeu, un QR par support : chaque QR est une station de jeu avec ses statistiques (onglet Trafic). Physique : 1 participation par jour ; digital : une seule fois par compte.'}
                </div>
                {fait.eventId && moduleActif && (
                  <div style={{ marginBottom: 18 }}>
                    <QrTraces grille sansAjout={carFait} eventId={fait.eventId} module={moduleActif} titre={nomAffiche} mode={sa ? 'sa' : 'pro'} />
                  </div>
                )}
                {aUnTirage && fait.eventId && (
                  <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 12 }}>
                    {tirage.mode === 'auto' ? `Tirage automatique le ${libelleDateTirage(localVersIso(tirage.date))}.` : 'Tirage manuel : lancez-le depuis l’écran Gagnants.'}
                    {tirage.publier && <> La liste des gagnants sera publiée : <a href={lienListeGagnants(fait.eventId)} target="_blank" rel="noreferrer" style={{ color: C.accent, fontWeight: 700 }}>{BASE}{lienListeGagnants(fait.eventId)}</a></>}
                  </div>
                )}
                </>}
                {montreFait('annonce') && <>
                <div style={{ fontSize: 13, fontWeight: 800, margin: carFait ? '0 0 8px' : '18px 0 8px' }}>Le texte pour l’annoncer</div>
                <textarea readOnly value={texte} style={{ ...CHAMP, minHeight: 150, resize: 'vertical' }} />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <a style={{ ...BTN2, textDecoration: 'none' }} target="_blank" rel="noreferrer"
                    href={`https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(nomAffiche)}&body=${encodeURIComponent(texte)}`}>Email</a>
                  <a style={{ ...BTN2, textDecoration: 'none' }} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(texte)}`}>WhatsApp</a>
                  <button style={BTN2} onClick={() => navigator.clipboard?.writeText(texte)}>Copier (Instagram, SMS…)</button>
                </div>
                </>}
              </>
            )}
            {carFait && ecransFait.length > 1 && <NavCarrousel n={ecransFait.length} i={iFait} setI={setEcranFait} />}

            {!carFait && <BlocAide />}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
              {sa ? (
                <>
                  {fait.superId && (estSuper || rejoindre) && <a style={{ ...BTN, textDecoration: 'none' }} href={`/dashboard/operations/${encodeURIComponent(fait.superId)}`}>Ouvrir le super event →</a>}
                  {!estSuper && !rejoindre && <a style={{ ...BTN, textDecoration: 'none' }} href="/dashboard/events">Voir les animations →</a>}
                  {p.id && <a style={{ ...BTN2, textDecoration: 'none' }} href={`/pro/historique${q}${opCle ? `&op=${encodeURIComponent(opCle)}` : ''}`}>Voir l’espace du pro</a>}
                </>
              ) : (
                <>
                  {opCle && <a style={{ ...BTN, textDecoration: 'none' }} href={`/pro/historique${q}&op=${encodeURIComponent(opCle)}`}>Ouvrir mon opération →</a>}
                  <a style={{ ...BTN2, textDecoration: 'none' }} href={`/pro${q}`}>Mes opérations</a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ── Etape 0 : que voulez-vous faire ? ──────────────────────────────── */
  if (!type || type === 'demande' || etape === 0) {
    /* Super event = orange, animation = bleu (lib/charte.ts). Memes cartes a
       halo des deux cotes ; seule la troisieme carte change selon les droits. */
    const toutesCartes: { t: TypeOp; titre: string; texte: string; icone: string; accent: string; cta: string }[] = [
      { t: 'animation', titre: 'Créer une animation', texte: sa ? `Chez ${p.nom ?? 'ce pro'} : un jeu, ses lots, gain immédiat ou tirage au sort.` : 'Chez vous : un jeu, vos lots, gain immédiat ou tirage au sort.', icone: 'game', accent: ACCENT_ANIM, cta: 'Commencer' },
      { t: 'rejoindre', titre: sa ? 'Intégrer un super event' : 'Rejoindre un super event', texte: sa ? 'Le pro devient une station de l’opération, tout de suite : le jeu est déjà choisi, il apparaît sur la carte.' : 'Devenez une station d’un festival ou d’une opération de commerçants : le jeu est déjà choisi, vous apparaissez sur la carte.', icone: 'pin', accent: ACCENT_SUPER, cta: 'Voir la carte' },
      sa || droits.creer_super_event
        ? { t: 'super', titre: 'Créer un super event', texte: 'Festival, association, groupement : plusieurs commerces, un même jeu, un grand tirage au sort.', icone: 'sparkle', accent: ACCENT_SUPER, cta: 'Commencer' }
        : { t: 'demande', titre: 'Proposer un super event', texte: 'Vous organisez un festival ou une opération de commerçants ? Flowin la crée avec vous.', icone: 'handshake', accent: ACCENT_SUPER, cta: 'Demander à Flowin' },
    ]
    /* Droits du pro (Super Admin, onglet « Droits » de sa fiche) : une carte dont le droit est retire disparait. */
    const cartes = sa ? toutesCartes : toutesCartes.filter(c => c.t === 'animation' ? droits.creer_animation : c.t === 'rejoindre' ? droits.rejoindre_super_event : true)
    return (
      <div style={{ maxWidth: 1000 }}>
        <style dangerouslySetInnerHTML={{ __html: PC_CSS }} />
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800 }}>Que voulez-vous faire ?</div>
            <div style={{ fontSize: 13.5, ...MUTED, marginTop: 4 }}>
              {sa ? <>Pour <b style={{ color: C.texte }}>{p.nom ?? 'ce pro'}</b> — exactement l’écran qu’il voit dans son espace.</> : 'Quatre étapes, avec à droite le jeu tel que vos clients le verront.'}
            </div>
          </div>
          {sa && onChangerPro && <button onClick={onChangerPro} style={{ ...BTN2, marginLeft: 'auto', padding: '9px 16px', fontSize: 13 }}>Changer de pro</button>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(260px,100%),1fr))', gap: 16 }}>
          {cartes.map(c => (
            <button key={c.t} className={`nop-carte${type === c.t ? ' nop-actif' : ''}`}
              style={{ ...choix(false), padding: '34px 26px 28px', background: '#fff', ['--acc' as string]: c.accent, ['--acc-tint' as string]: `${c.accent}17` } as React.CSSProperties}
              onClick={() => { if (mode === 'pro' && c.t === 'animation') { window.location.href = `/pro/nouvelle?pro=${encodeURIComponent(p.id)}&type=animation`; return } setType(c.t); setEtape(c.t === 'demande' ? 0 : 1); if (c.t === 'super' && module_ === 'spin') setModule(null) }}>
              <span className="nop-filet" />
              <div className="nop-halo"><Ico k={c.icone} size={32} /></div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{c.titre}</div>
              <div style={{ fontSize: 13, ...MUTED, marginTop: 8, lineHeight: 1.55, maxWidth: 260 }}>{c.texte}</div>
              <div className="nop-spacer" />
              <span className="nop-cta">{c.cta} <span className="nop-fleche">→</span></span>
            </button>
          ))}
        </div>
        {type === 'demande' && (
          <div style={{ ...CARD, marginTop: 22, border: `1.5px dashed ${C.or}`, background: 'linear-gradient(135deg,rgba(245,161,0,.06),rgba(14,165,233,.06))' }}>
            <Titre t="Proposer un super event à Flowin" s="Seul Flowin crée les super events. Décrivez votre projet : l’équipe vous recontacte et le monte avec vous." />
            <Champ label="Nom envisagé"><input style={CHAMP} value={dNom} onChange={e => setDNom(e.target.value)} placeholder="Ex. Fête des commerçants 2027" /></Champ>
            <Champ label="Période souhaitée"><input style={CHAMP} value={dDates} onChange={e => setDDates(e.target.value)} placeholder="Ex. du 12 au 20 juin 2027" /></Champ>
            <Champ label="Votre projet"><textarea style={{ ...CHAMP, minHeight: 84 }} value={dDescription} onChange={e => setDDescription(e.target.value)} placeholder="Le lieu, le nombre de commerces envisagés, le public…" /></Champ>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(180px,100%),1fr))', gap: 10 }}>
              <Champ label="Personne à contacter"><input style={CHAMP} value={contactNom} onChange={e => setContactNom(e.target.value)} /></Champ>
              <Champ label="Téléphone"><input style={CHAMP} value={contactTel} onChange={e => setContactTel(e.target.value)} /></Champ>
              <Champ label="Email"><input style={CHAMP} value={contactEmail} onChange={e => setContactEmail(e.target.value)} /></Champ>
            </div>
            {envoi === 'echec' && <div style={{ fontSize: 13, color: '#B91C1C', fontWeight: 700, marginBottom: 10 }}>Demande non enregistrée{erreur ? ` — ${erreur}` : ''}. Appelez-nous ou réessayez.</div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <button style={BTN2} onClick={() => setType(null)}>Annuler</button>
              <button style={{ ...BTN, opacity: dNom.trim() && contactNom.trim() && (contactTel.trim() || contactEmail.trim()) ? 1 : 0.45 }}
                disabled={!(dNom.trim() && contactNom.trim() && (contactTel.trim() || contactEmail.trim())) || envoi === 'envoi'}
                onClick={envoyerDemandeSuperEvent}>{envoi === 'envoi' ? 'Envoi…' : 'Envoyer ma demande à Flowin'}</button>
            </div>
          </div>
        )}
      </div>
    )
  }

  const titreParcours = rejoindre ? (sa ? 'Intégrer un super event' : 'Rejoindre un super event') : estSuper ? 'Créer un super event' : 'Créer une animation'
  const ETAPES = rejoindre
    ? ['Super event', 'Jeu', 'Lots', 'Diffusion & QR']
    : estSuper ? (avecPhases ? ['Super event', 'Jeu', 'Lots', 'Les phases', 'Participants', 'Diffusion & QR'] : ['Super event', 'Jeu', 'Lots', 'Participants', 'Diffusion & QR'])
    : ['Votre animation', 'Jeu', 'Lots', 'Diffusion & QR']
  const jeuxProposes = estSuper ? JEUX.filter(j => j.m !== 'spin') : JEUX
  const nonVide = (b: Banque) => (b.questions || []).length > 0
  const banquesQuizBase = banques.filter(b => !(b.tags || []).includes('bonus') && sorteBanque(b.questions) !== 'bonus' && (nonVide(b) || b.id === banqueId))
  const banquesQuizTout = banqueSuggeree && !banquesQuizBase.some(b => b.id === banqueSuggeree.id)
    ? banquesQuizBase.concat({ ...banqueSuggeree, questions: suggestions, statut: 'valide' })
    : banquesQuizBase
  const banquesQuiz = banquesQuizTout.filter(b => BANQUES_STATION_NDS.indexOf(b.id) < 0)
  const banquesQuizStation = banquesQuizTout.filter(b => BANQUES_STATION_NDS.indexOf(b.id) >= 0)
  const banquesBonus = banques.filter(b => nonVide(b) && (sorteBanque(b.questions) === 'bonus' || sorteBanque(b.questions) === 'mixte' || (b.tags || []).includes('bonus')))
  const lotPrincipal = lotsNommes[0] ?? null
  const accent = type === 'animation' ? ACCENT_ANIM : ACCENT_SUPER
  const prosFiltres = (() => {
    const t = recherchePro.trim().toLowerCase()
    const l = t ? prosCatalogue.filter(x => [x.nom, x.contact, x.ville, x.secteur].some(v => (v ?? '').toLowerCase().includes(t))) : prosCatalogue
    return l.slice().sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'))
  })()
  const ligneBanque = (b: Banque) => (
    <button key={b.id} style={{ ...choix(banqueId === b.id), padding: '12px 14px' }}
      onClick={() => { setBanqueId(banqueId === b.id ? null : b.id); setVoieFlowin(false) }}>
      <b>{b.nom}</b> <span style={MUTED}>· {(b.questions || []).length} questions · {b.statut === 'valide' ? 'validée' : 'brouillon'}</span>
    </button>
  )

  if (rejoindre3 && etape >= 1) {
    const peutEnvoyer = !!p.id || demo
    const retourReprise = `/rejoindre?se=${encodeURIComponent(seId)}&reprise=1`
    const nomAff = nomCommerce.trim() || (demo ? 'Commerce Démo' : '')
    const villeAff = ville.trim() || (demo ? 'Ville Démo' : '')
    const b1 = bloque[1]
    const lieux = se && se.lat != null && se.lng != null
      ? [{ id: se.id, nom: se.nom, lat: se.lat, lng: se.lng, module: se.module, couleur: ACCENT_SUPER }]
        .concat(stationGeo ? [{ id: 'ma-station', nom: nomAff || 'Votre station', lat: stationGeo.lat, lng: stationGeo.lng, module: se.module, couleur: ACCENT_ANIM }] : [])
      : []
    /* Editeur de lot (maquette 10/12, ecran 4) : un type de lot a la fois, onglets si plusieurs. */
    const iLot = Math.min(lotCourant, lots.length - 1)
    const lotEd = lots[iLot]
    const bLot = sansLots ? null : !lotsNommes.length ? 'Décrivez votre lot.' : null
    const ajouterLot = () => { setLots(ls => ls.concat({ ...lotVide(), quantite: 1 })); setLotCourant(lots.length) }
    const retirerLot = (id: string) => { setLots(ls => ls.length > 1 ? ls.filter(l => l.id !== id) : ls); setLotCourant(0) }
    const adresseBillet = [adresse.trim(), [cp.trim(), ville.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null
    /* Billet reel (BilletApercu) rendu a 390 px puis reduit pour tenir dans l'ecran, sans defilement. */
    const K_BILLET = 0.58
    const H_BILLET = 800
    const H_BILLET_VISITEUR = 300
    return (
      <div className="rj" data-rejoindre-ecran={etape}>
        <style dangerouslySetInnerHTML={{ __html: RJ_CSS }} />
        <BandeRejoindre etape={etape === 3 ? 3 : etape === 2 ? 2 : 1} rubrique={etape === 3 ? 'Mes billets' : 'Rejoindre'} />
        {etape === 1 && (
          <>
            <div className="rj-corps">
              <div><BoutonVideo video="superEvent" libelle="Voir la vidéo : le Super Event en 40 s" /></div>
              {!se ? (
                <>
                  <h2 className="rj-t">Quel super event ?</h2>
                  {supers.length === 0 && <p className="rj-s">Aucun super event ouvert aux inscriptions pour le moment.</p>}
                  <div style={{ display: 'grid', gap: 10 }}>
                    {supers.map(x => (
                      <CarteSuperEvent key={x.id} nom={x.nom} dates={(x.date_d ? libelleDates(x.date_d, x.date_f) : '[dates à compléter]') + (estSuperEventDemo(x) ? ' · DÉMO' : '')} jeu={libelleModule(x.module || GABARIT_MODULE)} actif={false} onClick={() => setSeId(x.id)} />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h2 className="rj-t">{se.nom}</h2>
                    <p className="rj-s">{se.date_d ? libelleDates(se.date_d, se.date_f) : '[dates à compléter]'}{supers.length > 1 && <> · <button type="button" className="rj-lien" onClick={() => setSeId('')}>Changer</button></>}</p>
                  </div>
                  {lieux.length > 0 && <div className="rj-carte"><SuperEventMap lieux={lieux} height={150} /></div>}
                  {peutEnvoyer ? (
                    <div className="rj-ok" data-identite-reprise>
                      <span className="rj-coche"><IcoCoche /></span>
                      <div><b>{nomAff || '—'}</b><small>{villeAff || '—'} · repris de votre profil</small></div>
                      {p.id && <a className="rj-lien rj-modif" href={`/pro/compte?pro=${encodeURIComponent(p.id)}`}>Modifier</a>}
                    </div>
                  ) : (
                    <div className="rj-ok rj-neutre" data-visiteur-info>
                      <div><b>Vous parcourez sans compte</b><small>Un compte pro est nécessaire pour envoyer la demande.</small></div>
                    </div>
                  )}
                </>
              )}
              {tenteEtape['1'] && b1 && <div className="rj-err" role="alert">{b1}{peutEnvoyer && p.id ? <> <a className="rj-lien" href={`/pro/compte?pro=${encodeURIComponent(p.id)}`}>Mon profil</a></> : null}</div>}
            </div>
            <div className="rj-pied">
              <button className="rj-btn" data-suivant onClick={() => { if (b1) { setTenteEtape(t => ({ ...t, '1': true })); return } setEtape(2); window.scrollTo({ top: 0 }) }}>Suivant</button>
              {!visiteur && <button type="button" className="rj-lien rj-bas" onClick={() => { setType(null); setEtape(0) }}>Changer de choix</button>}
            </div>
          </>
        )}
        {etape === 2 && (
          <>
            <div className="rj-corps" data-editeur-lot>
              <h2 className="rj-t">Votre lot</h2>
              {sansLots ? (
                <>
                  <div className="rj-ok" data-sans-lot>
                    <span className="rj-coche"><IcoCoche /></span>
                    <div><b>Simplement visible sur la carte</b><small>Sans lot, sans billet.</small></div>
                  </div>
                  <button type="button" className="rj-lien" onClick={() => setPersona('commerce')}>Je propose un lot</button>
                </>
              ) : lotEd ? (
                <>
                  {lots.length > 1 && (
                    <div className="rj-onglets" role="tablist" aria-label="Vos lots">
                      {lots.map((l, k) => (
                        <button key={l.id} type="button" role="tab" aria-selected={k === iLot} className={`rj-onglet${k === iLot ? ' on' : ''}`} onClick={() => setLotCourant(k)}>Lot {k + 1}</button>
                      ))}
                    </div>
                  )}
                  <label className="rj-f"><span>Description du lot</span>
                    <input className="rj-in" data-lot-description value={lotEd.nom} placeholder="Ex. : un panier garni" onChange={e => majLot(lotEd.id, 'nom', e.target.value)} />
                  </label>
                  <label className="rj-f"><span>Conditions d’utilisation</span>
                    <textarea className="rj-in" data-lot-conditions rows={2} value={lotEd.conditions} placeholder="Ex. : sur présentation du billet" onChange={e => majLot(lotEd.id, 'conditions', e.target.value)} />
                  </label>
                  <div className="rj-f"><span>Nombre de lots identiques</span>
                    <div className="rj-qte" data-lot-quantite>
                      <button type="button" aria-label="Un lot de moins" disabled={lotEd.quantite <= 1} onClick={() => majLot(lotEd.id, 'quantite', Math.max(1, (Number(lotEd.quantite) || 1) - 1))}>−</button>
                      <strong aria-live="polite">{Math.max(1, Number(lotEd.quantite) || 1)}</strong>
                      <button type="button" aria-label="Un lot de plus" disabled={lotEd.quantite >= 99} onClick={() => majLot(lotEd.id, 'quantite', Math.min(99, (Number(lotEd.quantite) || 1) + 1))}>+</button>
                    </div>
                  </div>
                  <button type="button" className="rj-ajout" data-ajouter-lot onClick={ajouterLot}>+ Ajouter un autre lot</button>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    {lots.length > 1 && <button type="button" className="rj-lien" onClick={() => retirerLot(lotEd.id)}>Retirer ce lot</button>}
                    <button type="button" className="rj-lien" data-sans-lot-choix onClick={() => setPersona('annonceur')}>Sans lot, simplement visible</button>
                  </div>
                </>
              ) : null}
              {tenteEtape['2'] && bLot && <div className="rj-err" role="alert">{bLot}</div>}
            </div>
            <div className="rj-pied">
              <button className="rj-btn" data-valider-lot onClick={() => { if (bLot) { setTenteEtape(t => ({ ...t, '2': true })); return } setEtape(3); window.scrollTo({ top: 0 }) }}>{sansLots ? 'Valider' : 'Valider le lot'}</button>
              <button type="button" className="rj-lien rj-bas" onClick={() => setEtape(1)}>← Retour</button>
            </div>
          </>
        )}
        {etape === 3 && (
          <>
            <div className="rj-corps" data-mes-billets>
              {sansLots || !lotsNommes.length ? (
                <>
                  <h2 className="rj-t">Mes billets</h2>
                  <p className="rj-s">Aucun billet : votre commerce est visible sur la carte, sans lot.</p>
                </>
              ) : (
                <div className="rj-billets" aria-label="Vos billets">
                  {lotsNommes.map((l, k) => {
                    const n = Math.max(1, Number(l.quantite) || 1)
                    return (
                      <div key={l.id} className="rj-billet" data-billet={k + 1}>
                        <div className="rj-stock" data-stock><span><b>{n}</b>{n > 1 ? 'billets en jeu' : 'billet en jeu'}</span>{lotsNommes.length > 1 && <span>{k + 1} / {lotsNommes.length}</span>}</div>
                        {/* Visiteur sans compte : le pied (creer un compte / se connecter) est plus haut, le billet defile dans son cadre. */}
                        <div className={`rj-reduit${peutEnvoyer ? '' : ' rj-defile'}`} data-billet-cadre style={{ ['--k' as string]: K_BILLET, ['--h' as string]: `${Math.round(H_BILLET * K_BILLET)}px`, ['--hv' as string]: `${H_BILLET_VISITEUR}px` } as React.CSSProperties}>
                          <div className="rj-taille"><div>
                            <BilletApercu
                              commerce={nomAff || 'Votre commerce'}
                              adresse={adresseBillet}
                              logoCommerce={logoCommerce}
                              lot={l.nom.trim()}
                              valeur={null}
                              conditions={l.conditions.trim() || null}
                              operation={seId || null}
                              operationNom={se?.nom ?? null}
                              operationLogo={se?.logo_url ?? null}
                              hauteur={H_BILLET}
                            />
                          </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {envoi === 'echec' && <div className="rj-err" role="alert">Enregistrement impossible{erreur ? ` : ${erreur.replace(/\.+$/, '')}` : ''}. Réessayez.</div>}
            </div>
            <div className="rj-pied">
              {peutEnvoyer ? (
                <button className="rj-btn" data-publier disabled={envoi === 'envoi'} onClick={envoyer}>{envoi === 'envoi' ? 'Envoi…' : 'Envoyer ma demande'}</button>
              ) : !sessionVerifiee ? (
                <button className="rj-btn" disabled>Un instant…</button>
              ) : (
                <div data-compte-requis style={{ display: 'grid', gap: 8 }}>
                  <p className="rj-s" style={{ margin: 0, textAlign: 'center' }}>Un compte pro gratuit est nécessaire pour envoyer.</p>
                  <a className="rj-btn" onClick={sauverBrouillon} href={`/pro/premiere-fois?retour=${encodeURIComponent(retourReprise)}`}>Créer mon compte</a>
                  <a className="rj-lien rj-bas" onClick={sauverBrouillon} href={`/pro/connexion?retour=${encodeURIComponent(retourReprise)}`}>J’ai déjà un compte</a>
                </div>
              )}
              <button type="button" className="rj-lien rj-bas" onClick={() => setEtape(2)}>← Retour</button>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: PC_CSS }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <span style={{ width: 38, height: 38, borderRadius: 999, background: `${accent}17`, color: accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          <Ico k={type === 'animation' ? 'game' : rejoindre ? 'pin' : 'sparkle'} size={19} />
        </span>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{estSuper || rejoindre ? <><LogoSuperEvent taille={30} /> <span style={{ fontSize: 15, marginLeft: 4 }}>· {titreParcours}</span></> : titreParcours}</div>
          {sa && p.id && <div style={{ fontSize: 12.5, ...MUTED }}>Pour {p.nom}</div>}
        </div>
        <button onClick={() => { setType(null); setEtape(0) }} style={{ marginLeft: 'auto', border: 'none', background: 'none', color: C.attenue, fontWeight: 700, cursor: 'pointer', fontSize: 12.5 }}>Changer de choix</button>
      </div>
      <div style={{ margin: '10px 0 20px' }}>
        <PastillesEtapes etapes={ETAPES} courante={etape - 1} onAller={i => aller(i + 1)} />
      </div>

      <div className={etape === FIN && avecCommande ? 'pc-grille pc-grille-fin' : 'pc-grille'}>
        <div style={CARD}>

          {/* ── 1. L'ANIMATION / LE SUPER EVENT ── */}
          {etape === 1 && !rejoindre && (
            <>
              <Titre t={estSuper ? 'Le super event' : 'Votre animation'}
                s={estSuper ? 'Le nom que verront les joueurs et les commerces, et la période du jeu.' : 'Le nom que verront les clients et la période du jeu.'} />
              <Champ label={estSuper ? 'Nom du super event' : 'Nom de l’animation'}>
                <input style={CHAMP} value={nom} onChange={e => setNom(e.target.value)} placeholder={estSuper ? 'Ex. Fête des commerçants 2027' : 'Ex. Jeu d’été chez nous'} />
              </Champ>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12 }}>
                <Champ label="Du"><input style={CHAMP} type="date" value={dateD} onChange={e => { setDateD(e.target.value); if (dateF && e.target.value && dateF < e.target.value) setDateF(e.target.value) }} /></Champ>
                <Champ label="Au"><input style={CHAMP} type="date" value={dateF} min={dateD || undefined} onChange={e => setDateF(e.target.value)} /></Champ>
              </div>
              {estSuper ? (
                <Champ label="Logo du super event (facultatif)">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    {logoUrl && <img src={logoUrl} alt="" style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 10, border: `1px solid ${C.bordure}`, background: '#fff' }} onError={() => setLogoUrl('')} />}
                    <span style={{ ...BTN2, padding: '9px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, position: 'relative' }}>
                      <Ico k="upload" size={14} />{uploadEnCours ? 'Envoi…' : logoUrl ? 'Changer' : 'Choisir une image'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} disabled={uploadEnCours} onChange={onFichierLogo} />
                    </span>
                  </div>
                  {uploadErreur && <div style={{ fontSize: 12, color: '#B45309', fontWeight: 700, marginTop: 6 }}>{uploadErreur}</div>}
                  <div style={{ fontSize: 12, ...MUTED, marginTop: 6 }}>Il s’affiche en tête du jeu, sur toutes les stations.</div>
                </Champ>
              ) : (
                <div style={{ background: C.subtil, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: '12px 14px', fontSize: 13 }}>
                  <div style={LABEL}>{sa ? 'Établissement du pro' : 'Votre établissement'}</div>
                  <b>{p.nom ?? '—'}</b>
                  <div style={MUTED}>{[p.adresse, [p.code_postal, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Adresse à compléter'}</div>
                  {!sa && <a href={`/pro/compte${q}`} style={{ fontSize: 12.5, fontWeight: 700, color: C.accent }}>Modifier mes coordonnées</a>}
                </div>
              )}
            </>
          )}

          {etape === 1 && rejoindre && (
            <>
              <Titre t="Quel super event ?" s="Choisissez l’opération : son jeu est déjà choisi par l’organisateur." />
              <div style={{ margin: '0 0 14px' }}><BoutonVideo video="superEvent" libelle="Voir la vidéo : le Super Event en 40 s" /></div>
              {visiteur && (
                <div role="note" data-visiteur-info style={{ background: C.violetClair, border: `1px solid ${C.bordureChamp}`, borderRadius: 14, padding: '10px 14px', marginBottom: 14, fontSize: 13, lineHeight: 1.55 }}>
                  <b>Vous parcourez sans compte.</b> Choisissez l’opération, le jeu, les lots, la diffusion et regardez l’aperçu en direct. Pour <b>envoyer votre demande à Flowin</b>, il faudra un compte pro (gratuit, créé en 2 minutes) : vous le créerez à la dernière étape et votre saisie sera conservée.
                </div>
              )}
              {autonome && supers.some(s => s.lat != null && s.lng != null) && (
                <div style={{ marginBottom: 14 }}>
                  <SuperEventMap
                    lieux={supers.map(s => ({ id: s.id, nom: s.nom, lat: s.lat ?? null, lng: s.lng ?? null, module: s.module, couleur: ACCENT_SUPER }))}
                    height={220}
                    onSelect={setSeId}
                  />
                </div>
              )}
              {supers.length === 0 && <div style={{ fontSize: 13, ...MUTED, marginBottom: 12 }}>Aucun super event ouvert aux inscriptions pour le moment.</div>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', gap: 10, marginBottom: 18 }}>
                {supers.map(s => (
                  <CarteSuperEvent key={s.id} nom={s.nom} dates={(s.date_d ? libelleDates(s.date_d, s.date_f) : '[dates à compléter]') + (estSuperEventDemo(s) ? ' · DÉMO' : '')} jeu={libelleModule(s.module || GABARIT_MODULE)} actif={seId === s.id} onClick={() => setSeId(s.id)} />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                {([['commerce', sa ? 'Station jeu : il accueille le jeu' : 'Station jeu : j’accueille le jeu'], ['annonceur', sa ? 'Sponsor, sans station' : 'Sponsor, sans station']] as const).map(([v, l]) => (
                  <button key={v} style={{ ...choix(persona === v), padding: '10px 14px', fontWeight: 700, fontSize: 13 }} onClick={() => setPersona(v)}>{l}</button>
                ))}
              </div>
              <Champ label={persona === 'commerce' ? 'Nom du commerce (affiché sur la carte)' : 'Nom de la structure'}>
                <input style={CHAMP} value={nomCommerce} onChange={e => setNomCommerce(e.target.value)} />
              </Champ>
              <Champ label={persona === 'commerce' ? 'Catégorie' : 'Secteur d’activité'}>
                {persona === 'commerce'
                  ? <SelectActivite id="rej-categorie" style={CHAMP} valeur={categorie} onChange={setCategorie} />
                  : (
                    <select style={CHAMP} value={categorie} onChange={e => setCategorie(e.target.value)}>
                      <option value="">— Choisir —</option>
                      {(SECTEURS_PRO as readonly string[]).map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  )}
                <PrecisionAutre secteur={categorie} valeur={categorieAutre} onChange={setCategorieAutre} id="rej-categorie-autre" style={{ ...CHAMP }} />
              </Champ>
              {persona === 'commerce' && (
                <Champ label="Adresse"><input style={CHAMP} value={adresse} onChange={e => setAdresse(e.target.value)} placeholder="N°, rue" /></Champ>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: persona === 'commerce' ? '1fr 2fr' : '1fr', gap: 12 }}>
                {persona === 'commerce' && <Champ label="Code postal"><input style={CHAMP} value={cp} onChange={e => setCp(e.target.value)} /></Champ>}
                <Champ label="Ville"><input style={CHAMP} value={ville} onChange={e => setVille(e.target.value)} /></Champ>
              </div>
              {persona === 'commerce' && (
                <div style={{ fontSize: 12, ...MUTED, marginTop: -4, marginBottom: 12 }}>La station est placée sur la carte à partir de cette adresse.</div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12 }}>
                <Champ label="Participation du"><input style={CHAMP} type="date" value={dateD} onChange={e => setDateD(e.target.value)} /></Champ>
                <Champ label="Au"><input style={CHAMP} type="date" value={dateF} min={dateD || undefined} onChange={e => setDateF(e.target.value)} /></Champ>
              </div>
            </>
          )}
          {etape === 1 && btnSuivant(2)}

          {/* ── 2. JEU ── */}
          {etape === 2 && rejoindre && (
            <>
              <Titre t="Le jeu de l’opération" s="Choisi par l’organisateur : la station le propose, les gagnants sont tirés au sort." />
              <div style={{ ...choix(true), cursor: 'default', display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ width: 48, height: 48, borderRadius: 999, background: `${ACCENT_SUPER}17`, color: ACCENT_SUPER, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><IcoModule module={moduleActif || GABARIT_MODULE} size={22} /></span>
                <span><span style={{ display: 'block', fontSize: 17, fontWeight: 800 }}>{libelleModule(moduleActif)}</span><span style={{ fontSize: 13, ...MUTED }}>{se?.nom}</span></span>
              </div>
              <div style={{ fontSize: 12.5, ...MUTED, marginTop: 12 }}>Le jeu s’affiche à droite, tel que les clients le verront sur leur téléphone.</div>
            </>
          )}

          {etape === 2 && !rejoindre && (
            <>
              <Titre t="Quel jeu ?" s={estSuper ? 'Choisi une fois pour tout le super event : chaque station le propose. Tirage au sort uniquement.' : 'Touchez un jeu : il s’affiche à droite tel que les clients le verront.'} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(170px,100%),1fr))', gap: 10, marginBottom: 18 }}>
                {jeuxProposes.map(g => (
                  <button key={g.m} style={{ ...choix(module_ === g.m), display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }} onClick={() => { if (module_ !== g.m) { setModule(g.m); setCfgJeu({}) } }}>
                    <span style={{ width: 40, height: 40, borderRadius: 999, background: module_ === g.m ? C.accent : `${C.accent}14`, color: module_ === g.m ? '#fff' : C.accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><IcoModule module={g.m} size={20} /></span>
                    <span style={{ fontWeight: 800, fontSize: 15 }}>{g.t}</span>
                    <span style={{ fontSize: 12, ...MUTED }}>{g.s}</span>
                  </button>
                ))}
              </div>

              {(module_ === 'spin' || module_ === 'vote') && (
                <>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>{module_ === 'spin' ? 'Les segments de la roue' : 'Les éléments soumis au vote'}</div>
                  <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 10 }}>
                    {module_ === 'spin' ? 'Un segment gagnant porte le nom du lot qu’il fait gagner ; cochez « perdant » pour les cases sans lot.' : 'Produits, plats, artistes… au moins deux.'}
                  </div>
                  <ConfigJeu module={module_} cfg={cfgJeu} onChange={setCfgJeu} />
                </>
              )}

              {jeu?.banque && (
                <>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>{sa ? 'Les questions' : 'Vos questions'}</div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {banquesQuiz.map(ligneBanque)}
                    {banquesQuiz.length === 0 && <div style={{ fontSize: 13, ...MUTED }}>{sa ? 'Aucune banque de questions.' : 'Vous n’avez pas encore de banque de questions.'}</div>}
                    {banquesQuizStation.length > 0 && (
                      <details open={banquesQuizStation.some(b => b.id === banqueId)}>
                        <summary style={{ fontSize: 12.5, fontWeight: 700, cursor: 'pointer', ...MUTED, margin: '4px 0 8px' }}>Banques propres à une station NDS2026 ({banquesQuizStation.length})</summary>
                        <div style={{ display: 'grid', gap: 8 }}>{banquesQuizStation.map(ligneBanque)}</div>
                      </details>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {(sa || droits.creer_banques) && <a href={sa ? '/dashboard/banques' : `/pro/banques/nouvelle${q}&tags=quiz&depuis=jeu`} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: 'none', padding: '9px 16px', fontSize: 13 }}>+ Créer une banque</a>}
                    <button style={{ ...BTN2, padding: '9px 16px', fontSize: 13, ...(panneauSuggestions ? { borderColor: C.magenta } : {}) }} onClick={() => { setPanneauSuggestions(v => !v); setVoieFlowin(false) }}>3 questions suggérées, à adapter</button>
                    {!sa && <button style={{ ...BTN2, padding: '9px 16px', fontSize: 13, ...(voieFlowin ? { borderColor: C.magenta } : {}) }} onClick={() => { setVoieFlowin(true); setBanqueId(null); setPanneauSuggestions(false) }}>Je n’ai pas de questions : demander à Flowin</button>}
                  </div>

                  {panneauSuggestions && (
                    <div style={{ marginTop: 12, background: C.subtil, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>3 questions suggérées</div>
                      <div style={{ fontSize: 12, ...MUTED, marginBottom: 12, lineHeight: 1.5 }}>
                        Des exemples à remplacer par de vraies questions. Modifiez l’intitulé et les 4 réponses, cochez la bonne, puis validez.
                      </div>
                      {suggestions.map((s, i) => (
                        <div key={s.id} style={{ border: `1.5px solid ${C.bordureChamp}`, borderRadius: 14, padding: 12, marginBottom: 10, background: '#fff' }}>
                          <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: C.attenue, marginBottom: 6 }}>Exemple {i + 1}/3 — à modifier</div>
                          <input style={CHAMP} value={s.texte} onChange={e => majSuggestion(i, { texte: e.target.value })} placeholder="Intitulé de la question" />
                          <div style={{ display: 'grid', gap: 7, marginTop: 8 }}>
                            {s.options.map((opt, oi) => (
                              <div key={oi} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <input type="radio" name={`sugg-bonne-${s.id}`} checked={s.bonne === oi} onChange={() => majSuggestion(i, { bonne: oi })} title="Bonne réponse" />
                                <input style={{ ...CHAMP, flex: 1 }} value={opt} onChange={e => majOptionSuggestion(i, oi, e.target.value)} placeholder={`Réponse ${oi + 1}`} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button style={{ ...BTN, padding: '11px 20px', fontSize: 14, opacity: suggestionsCompletes ? 1 : 0.45 }}
                          disabled={!suggestionsCompletes || validationSuggestions === 'enregistrement'}
                          onClick={validerSuggestions}>
                          {validationSuggestions === 'enregistrement' ? 'Enregistrement…' : 'Valider'}
                        </button>
                        {!suggestionsCompletes && <span style={{ fontSize: 12, color: '#B45309', fontWeight: 700 }}>Complétez l’intitulé et les 4 réponses des 3 questions.</span>}
                      </div>
                      {validationSuggestions === 'ok' && <div style={{ fontSize: 12.5, color: '#15803D', fontWeight: 700, marginTop: 8 }}>Questions enregistrées et sélectionnées pour ce jeu.</div>}
                      {validationSuggestions === 'echec' && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 8 }}>Enregistrement impossible — réessayez.</div>}
                    </div>
                  )}

                  {voieFlowin && (
                    <div style={{ marginTop: 12, background: 'linear-gradient(135deg,rgba(245,161,0,.08),rgba(14,165,233,.08))', border: `1.5px dashed ${C.or}`, borderRadius: 14, padding: 14 }}>
                      <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 10, lineHeight: 1.5 }}>Dites-nous en quelques mots votre activité : Flowin vous propose un questionnaire prêt à l’emploi.</div>
                      <Champ label="Thème des questions"><textarea style={{ ...CHAMP, minHeight: 64 }} value={theme} onChange={e => setTheme(e.target.value)} placeholder="Ex. notre métier, l’histoire du quartier, nos produits…" /></Champ>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <Champ label="Personne à contacter"><input style={CHAMP} value={contactNom} onChange={e => setContactNom(e.target.value)} /></Champ>
                        <Champ label="Téléphone"><input style={CHAMP} value={contactTel} onChange={e => setContactTel(e.target.value)} /></Champ>
                      </div>
                      <Champ label="Email"><input style={CHAMP} value={contactEmail} onChange={e => setContactEmail(e.target.value)} /></Champ>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button style={{ ...BTN, padding: '11px 20px', fontSize: 14, opacity: theme.trim() && contactNom.trim() && contactTel.trim() && contactEmail.trim() ? 1 : 0.45 }}
                          disabled={!(theme.trim() && contactNom.trim() && contactTel.trim() && contactEmail.trim())}
                          onClick={async () => {
                            const r = await enregistrerDemandeQuiz({ proId: p.id, proNom: p.nom ?? '', theme, contactNom, contactTel, contactEmail, animationNom: nom, jeu: jeu?.t, dateD: dateD || null, dateF: dateF || null })
                            setDemandeFlowin(r.ok ? 'ok' : 'echec')
                          }}>Envoyer ma demande à Flowin</button>
                        <a href={`tel:${TEL_FLOWIN.replace(/\s/g, '')}`} style={{ fontSize: 13, fontWeight: 700, color: C.accent }}>ou appelez le {TEL_FLOWIN}</a>
                      </div>
                      {demandeFlowin === 'ok' && <div style={{ fontSize: 12.5, color: '#15803D', fontWeight: 700, marginTop: 8 }}>Demande envoyée : Flowin prépare votre questionnaire. Vous pouvez continuer.</div>}
                      {demandeFlowin === 'echec' && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 8 }}>Demande non enregistrée : appelez-nous.</div>}
                    </div>
                  )}

                  {module_ === GABARIT_MODULE && (
                    <>
                      <div style={{ fontSize: 14, fontWeight: 800, margin: '18px 0 4px' }}>Questions bonus</div>
                      <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 8 }}>Le bonus rapporte un ticket de plus. Sans banque bonus, l’écran bonus n’apparaît pas.</div>
                      <div style={{ display: 'grid', gap: 8 }}>
                        {banquesBonus.map(b => {
                          const on = bonusIds.indexOf(b.id) >= 0
                          return (
                            <button key={b.id} style={{ ...choix(on), padding: '12px 14px' }} onClick={() => setBonusIds(ids => (on ? ids.filter(x => x !== b.id) : ids.concat(b.id)))}>
                              <b>{b.nom}</b> <span style={MUTED}>· {(b.questions || []).length} questions</span>
                            </button>
                          )
                        })}
                        {banquesBonus.length === 0 && <div style={{ fontSize: 13, ...MUTED }}>Aucune banque bonus.</div>}
                      </div>
                      {(sa || droits.creer_banques) && (
                        <a href={sa ? '/dashboard/banques' : `/pro/banques/nouvelle${q}&tags=bonus&depuis=jeu`} target="_blank" rel="noreferrer" data-creer-banque-bonus style={{ ...BTN2, textDecoration: 'none', padding: '9px 16px', fontSize: 13, display: 'inline-block', marginTop: 10 }}>+ Créer une banque bonus</a>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {etape === 2 && !rejoindre && !estSuper && module_ && (
            <PersoMaster module={module_} valeur={master} onChange={setMaster} prefixeUpload={(p.id || 'pro').replace(/[^a-z0-9-]/gi, '')} />
          )}
          {etape === 2 && btnSuivant(3)}

          {/* ── 3. LOTS ── */}
          {etape === 3 && (
            <>
              <Titre t={estSuper ? 'Les lots du grand tirage' : sa ? 'Ses lots' : 'Vos lots'}
                s={estSuper ? 'Ce que le super event fait gagner. Chaque exemplaire est un rang du grand tirage au sort.'
                  : rejoindre ? 'Ce qui est mis en jeu dans la station. Les gagnants sont tirés au sort.'
                  : 'Une remise, un cadeau, une invitation : quantité, valeur et conditions. Gagné au tirage au sort, ou tout de suite.'} />
              {!estSuper && !rejoindre && <ChoixAchat valeur={achat} onChange={setAchat} />}
              {!estSuper && lotsExistants.filter(x => !lots.some(l => l.nom.trim().toLowerCase() === x.nom.toLowerCase())).length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={LABEL}>Reprendre un lot déjà créé</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {lotsExistants.filter(x => !lots.some(l => l.nom.trim().toLowerCase() === x.nom.toLowerCase())).map(x => (
                      <button key={x.nom} style={{ ...BTN2, padding: '7px 13px', fontSize: 12.5 }}
                        onClick={() => setLots(ls => ls.filter(l => l.nom.trim()).concat({ ...lotVide(module_ === 'spin' ? 'instantane' : 'tirage'), nom: x.nom, valeur: x.valeur, conditions: x.conditions }))}>
                        + {x.nom}{x.valeur ? ` · ${x.valeur} €` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {lots.map(l => (
                <SelecteurLot key={l.id} lot={l} retirable={lots.length > 1}
                  avecMode={!estSuper && !rejoindre && module_ !== 'spin'}
                  onChange={(champ, v) => majLot(l.id, champ, v)}
                  onRetirer={() => setLots(ls => ls.filter(x => x.id !== l.id))} />
              ))}
              <button style={{ ...BTN2, width: '100%', borderStyle: 'dashed', color: C.violet }} onClick={() => setLots(ls => ls.concat(lotVide(module_ === 'spin' ? 'instantane' : 'tirage')))}>+ Ajouter un lot</button>
              {!estSuper && <RecapLots lots={lots} achat={achat.obligatoire} tirage={aUnTirage && tirage.mode === 'auto' ? libelleDateTirage(localVersIso(tirage.date)) : ''} />}

              {aUnInstant && (
                <div style={{ marginTop: 16, background: C.subtil, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Gain immédiat : quand le joueur gagne-t-il ?</div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    {(['aleatoire', 'tousLesX'] as const).map(m => (
                      <button key={m} style={{ ...choix(modeInstant === m), flex: 1, padding: '9px 10px', textAlign: 'center', fontWeight: 700, fontSize: 13 }} onClick={() => setModeInstant(m)}>
                        {m === 'aleatoire' ? 'Au hasard' : '1 gagnant tous les X joueurs'}
                      </button>
                    ))}
                  </div>
                  {modeInstant === 'aleatoire'
                    ? <Champ label="Chances de gagner (%)"><input style={{ ...CHAMP, maxWidth: 140 }} type="number" min={1} max={100} value={probabilite} onChange={e => setProbabilite(Number(e.target.value))} /></Champ>
                    : <Champ label="Un gagnant tous les … joueurs"><input style={{ ...CHAMP, maxWidth: 140 }} type="number" min={2} value={everyX} onChange={e => setEveryX(Number(e.target.value))} /></Champ>}
                </div>
              )}

              {aUnTirage && (
                <div style={{ marginTop: 16, background: C.subtil, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>Tirage au sort : quand et comment ?</div>
                  <ChoixTirage value={tirage} onChange={setTirage} finEvenement={dateF || undefined} />
                </div>
              )}

              {lotPrincipal && !estSuper && (
                <div style={{ marginTop: 22 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>Le billet que recevra le gagnant</div>
                  <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 10 }}>Il le présente au commerce, qui le valide avec son code.</div>
                  <BilletApercu
                    commerce={(rejoindre ? nomCommerce : p.nom) || 'Votre commerce'}
                    adresse={[rejoindre ? adresse : p.adresse, rejoindre ? ville : p.ville].filter(Boolean).join(', ') || null}
                    logoCommerce={logoCommerce}
                    lot={lotPrincipal.nom.trim()} valeur={Number(lotPrincipal.valeur) || 0} conditions={lotPrincipal.conditions || null}
                    operation={rejoindre ? seId : null}
                    operationNom={rejoindre ? (se?.nom ?? null) : nom.trim() || null}
                    operationLogo={rejoindre ? (se?.logo_url ?? null) : null}
                  />
                </div>
              )}
            </>
          )}
          {etape === 3 && btnSuivant(estSuper ? (avecPhases ? ETAPE_PHASES : ETAPE_PROS) : FIN)}

          {/* ── 4. LES PHASES (super event) : deux cartes, dates reprises de l'événement, un geste par lot ── */}
          {avecPhases && etape === ETAPE_PHASES && (() => {
            const deux = !!debutJeu && !!dateD && debutJeu < dateD
            const ph = (id: string): Phase => (deux ? phaseLot[id] ?? 'avant' : 'pendant')
            const carte = (k: Phase) => (
              <div key={k} data-carte-phase={k} style={{ flex: '1 1 240px', border: `1.5px solid ${ORANGE_SE}`, borderRadius: 16, padding: 14, background: '#fff', opacity: k === 'avant' && !deux ? 0.5 : 1 }}>
                <div style={{ fontSize: 14, fontWeight: 900, color: ORANGE_SE }}>{LIBELLE_PHASE[k]}</div>
                <div style={{ fontSize: 12.5, ...MUTED, margin: '4px 0 10px' }}>
                  {k === 'avant'
                    ? <>Du <input type="date" style={{ ...CHAMP, width: 'auto', display: 'inline-block', padding: '4px 8px' }} value={debutJeu} max={dateD ? veille(dateD) : undefined} onChange={e => setDebutJeu(e.target.value)} /> {dateD ? `au ${libelleDates(veille(dateD), null)}` : ''}</>
                    : (dateD ? libelleDates(dateD, dateF || null) : '[dates à compléter]')}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {lotsNommes.filter(l => ph(l.id) === k).map(l => (
                    <button key={l.id} type="button" data-lot-phase={k} disabled={!deux}
                      onClick={() => setPhaseLot(m => ({ ...m, [l.id]: k === 'avant' ? 'pendant' : 'avant' }))}
                      style={{ border: 'none', borderRadius: 999, padding: '6px 11px', background: '#FFF4EC', color: ORANGE_SE, fontWeight: 800, fontSize: 12.5, cursor: deux ? 'pointer' : 'default' }}>
                      {l.nom.trim()}{deux ? (k === 'avant' ? ' →' : ' ←') : ''}
                    </button>
                  ))}
                  {k === 'pendant' && <span style={{ fontSize: 12, ...MUTED, alignSelf: 'center' }}>+ lots des commerces, jeu sur place</span>}
                </div>
              </div>
            )
            return (
              <>
                <Titre t="Les phases" s="Avant : places ou lots que vous choisissez. Pendant : lots des commerces, sur place. Tirage au sort à chaque phase." />
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>{carte('avant')}{carte('pendant')}</div>
                <button type="button" style={{ ...BTN2, marginTop: 12, fontSize: 12.5, padding: '7px 13px' }} onClick={() => setDebutJeu(deux ? '' : aujourdhui())}>
                  {deux ? 'Une seule phase' : 'Ajouter la phase avant'}
                </button>
              </>
            )
          })()}
          {avecPhases && etape === ETAPE_PHASES && btnSuivant(ETAPE_PROS)}

          {/* ── 4. PARTICIPANTS (super event, SA) ── */}
          {estSuper && etape === ETAPE_PROS && (
            <>
              <Titre t="Les pros participants" s="Chaque pro coché reçoit sa station tout de suite, avec le jeu du super event. Vous pourrez en ajouter d’autres ensuite ; les commerces peuvent aussi demander à le rejoindre." />
              <input style={{ ...CHAMP, marginBottom: 10 }} value={recherchePro} onChange={e => setRecherchePro(e.target.value)} placeholder="Rechercher un pro (nom, contact, ville, secteur)…" />
              <div style={{ fontSize: 12.5, ...MUTED, marginBottom: 10 }}>
                {participants.length === 0 ? 'Aucun pro sélectionné : le super event peut être créé vide.' : `${participants.length} pro${participants.length > 1 ? 's' : ''} sélectionné${participants.length > 1 ? 's' : ''}.`}
              </div>
              <div style={{ maxHeight: 460, overflowY: 'auto', paddingRight: 4 }}>
                {prosFiltres.map(x => {
                  const on = participants.indexOf(x.id) >= 0
                  return (
                    <button key={x.id} type="button" className={`pc-ligne-pro${on ? ' sel' : ''}`}
                      onClick={() => setParticipants(ps => (on ? ps.filter(i => i !== x.id) : ps.concat(x.id)))}>
                      <span style={{ width: 22, height: 22, borderRadius: 7, background: on ? ACCENT_SUPER : '#fff', border: on ? 'none' : `1.5px solid ${C.bordureChamp}`, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{on && <Ico k="check" size={13} />}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ display: 'block', fontSize: 13.5 }}>{x.nom ?? x.id}</b>
                        <span style={{ fontSize: 12, ...MUTED }}>{[x.contact, x.ville, x.secteur].filter(Boolean).join(' · ') || '—'}</span>
                      </span>
                      <span style={{ fontSize: 12, ...MUTED, textAlign: 'right', flexShrink: 0 }}>{[x.tel, x.email].filter(Boolean).join(' · ')}</span>
                    </button>
                  )
                })}
                {prosFiltres.length === 0 && <div style={{ fontSize: 13, ...MUTED }}>Aucun pro ne correspond.</div>}
              </div>
            </>
          )}
          {estSuper && etape === ETAPE_PROS && btnSuivant(FIN)}

          {/* ── FIN. DIFFUSION & RECAP ── */}
          {etape === FIN && (() => {
            /* Animation d'un pro : publication en carrousel. Les autres parcours gardent leur écran unique. */
            const carFin = avecCommande
            const ecransFin = ['diffusion', ...(qrPossibles ? ['qr'] : []), 'logo', ...(commande ? ['offres', 'options'] : []), 'recap']
            const iFin = Math.min(ecranFin, ecransFin.length - 1)
            const montre = (k: string) => !carFin || ecransFin[iFin] === k
            const offreSel = OFFRES_ANIMATION.find(x => x.cle === offreAnim) || OFFRES_ANIMATION[0]
            return (
            <div {...(carFin ? glisserFin : {})} data-publication={carFin ? ecransFin[iFin] : undefined}>
              {montre('diffusion') && <>
              <Titre t="Diffusion" s={carFin ? 'Le QR et le lien du jeu sont créés pour vous. Flowin prépare en plus :' : 'Le QR et le lien du jeu sont créés automatiquement. Cochez ce que Flowin doit préparer en plus, et créez vos QR tracés.'} />
              {!estSuper && [
                { v: diffPhysique, set: setDiffPhysique, t: 'QR code imprimé', s: 'Produit par Flowin, à afficher en magasin', i: 'shop' },
                { v: diffDigital, set: setDiffDigital, t: 'Lien pour les réseaux', s: 'À coller dans les posts, emails et messages', i: 'instagram' },
              ].map(o => (
                <button key={o.t} style={{ ...choix(o.v), display: 'flex', gap: 12, alignItems: 'center', width: '100%', marginBottom: 8 }} onClick={() => o.set(!o.v)}>
                  <span style={{ width: 22, height: 22, borderRadius: 7, background: o.v ? C.degrade : '#fff', border: o.v ? 'none' : `1.5px solid ${C.bordureChamp}`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{o.v && <Ico k="check" size={13} />}</span>
                  <span style={{ color: C.accent, display: 'inline-flex' }}><Ico k={o.i} size={18} /></span>
                  <span><b style={{ display: 'block' }}>{o.t}</b><span style={{ fontSize: 12.5, ...MUTED }}>{o.s}</span></span>
                </button>
              ))}
              {estSuper && <div style={{ fontSize: 13, ...MUTED, lineHeight: 1.5 }}>Chaque station reçoit son QR de jeu à la création ; le lien d’inscription des commerces est donné à la fin.</div>}
              </>}

              {qrPossibles && montre('qr') && (
                <div style={{ marginTop: carFin ? 0 : 14, border: `1px solid ${C.bordure}`, borderRadius: 14, padding: 14, background: '#fff' }}>
                  <div style={{ fontSize: carFin ? 18 : 14, fontWeight: 800 }}>{carFin ? 'Vos QR tracés' : 'QR tracés — autant que vous voulez'}</div>
                  <div style={{ fontSize: 12.5, ...MUTED, margin: '3px 0 8px', lineHeight: 1.5, display: carFin ? 'none' : undefined }}>
                    {carFin ? '' : 'Un QR par support (vitrine, caisse, Facebook, Instagram…) : chacun est une station de jeu avec ses statistiques. Publiés dès la création, sans attente.'}
                  </div>
                  {QR_PAR_DEFAUT.concat(qrBrouillons.map(q => ({ id: null, nom: q.nom, support: q.support, type: q.type, source_qr: '', publie: true }))).map((q, i) => {
                    const idxBrouillon = i - QR_PAR_DEFAUT.length
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: i ? `1px solid ${C.bordure}` : 'none', flexWrap: 'wrap' }}>
                        <b style={{ fontSize: 13 }}>{q.nom}</b><BadgeTypeQr type={q.type} />
                        <span style={{ fontSize: 12, ...MUTED, flex: 1, minWidth: 160 }}>{q.support}{idxBrouillon < 0 ? ' · inclus' : ''}{carFin ? '' : ` — ${REGLE_TYPE_QR[q.type]}`}</span>
                        {idxBrouillon >= 0 && (
                          <button aria-label={`Retirer ${q.nom}`} style={{ ...BTN2, padding: '6px 10px', color: '#B91C1C', display: 'inline-flex' }}
                            onClick={() => setQrBrouillons(l => l.filter((_, j) => j !== idxBrouillon))}><Ico k="trash" size={14} /></button>
                        )}
                      </div>
                    )
                  })}
                  <div style={{ marginTop: 10 }}>
                    <FormulaireQr libelle="+ Ajouter ce QR" onAjouter={q => setQrBrouillons(l => l.concat(q))} />
                  </div>
                  {rejoindre && <div style={{ fontSize: 12, ...MUTED, marginTop: 8 }}>Les QR sont créés sur la station dès le rattachement.</div>}
                </div>
              )}

              {rejoindre && !sa && (
                <Champ label="Un mot pour l’organisateur (facultatif)">
                  <textarea style={{ ...CHAMP, minHeight: 64 }} value={offre} onChange={e => setOffre(e.target.value)} />
                </Champ>
              )}


              {carFin && montre('logo') && (
                <div data-logo>
                  <Titre t="Votre logo" s="Il apparaît sur le jeu et sur les billets gagnants." />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, border: `1.5px dashed ${C.bordureChamp}`, borderRadius: 16, padding: 16, background: '#fff' }}>
                    <div style={{ width: 84, height: 84, borderRadius: 14, background: C.subtil, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                      {logoCommerce ? <img src={logoCommerce} alt="Votre logo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /> : <span style={{ fontSize: 12, ...MUTED, fontWeight: 700 }}>Aucun logo</span>}
                    </div>
                    <label style={{ ...BTN2, position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Ico k="upload" size={14} />{logoEnvoi === 'envoi' ? 'Envoi…' : logoCommerce ? 'Changer' : 'Ajouter mon logo'}
                      <input data-logo-fichier type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} disabled={logoEnvoi === 'envoi'} onChange={onLogoCommerce} />
                    </label>
                  </div>
                  {logoEnvoi && logoEnvoi !== 'envoi' && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 8 }}>{logoEnvoi}</div>}
                  {logoManquant && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 10 }}>Ajoutez votre logo pour personnaliser vos billets.</div>}
                </div>
              )}
              {commande && montre('offres') && (
                <div data-reglement>
                  <Titre t="Nos offres" s="Votre jeu est prêt. Choisissez votre offre." />
                  <div style={{ display: 'grid', gap: 8 }}>
                    {OFFRES_ANIMATION.map((o, k) => (
                      <button key={o.cle} type="button" data-offre={o.cle} aria-pressed={offreAnim === o.cle} style={{ ...choix(offreAnim === o.cle), textAlign: 'left', minHeight: 64, position: 'relative' }} onClick={() => setOffreAnim(o.cle)}>
                        {k === 0 && <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', background: C.violet, color: '#fff', borderRadius: 999, padding: '2px 9px', marginBottom: 4 }}>Pour commencer</span>}
                        <b style={{ display: 'block', fontSize: k === 0 ? 17 : 15 }}>{o.nom}</b><span style={{ fontSize: k === 0 ? 20 : 15, fontWeight: 900 }}>{o.prix}</span>
                        <span style={{ display: 'block', fontSize: 12.5, ...MUTED }}>{o.detail}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {commande && montre('options') && (
                <div data-options>
                  <Titre t="Une option ?" s="Facultatif." />
                  <div style={{ display: 'grid', gap: 8 }}>
                    <button type="button" data-opt="quiz-flowin" aria-pressed={optQuizFlowin} style={{ ...choix(optQuizFlowin), textAlign: 'left', minHeight: 64 }} onClick={() => setOptQuizFlowin(v => !v)}>
                      <b style={{ display: 'block' }}>{optQuizFlowin ? '✓ ' : ''}{OPTION_QUIZ_FLOWIN.nom}</b>
                      <span style={{ fontSize: 17, fontWeight: 900 }}>{prixOptionQuiz(offreAnim)}</span>
                      <span style={{ display: 'block', fontSize: 12.5, ...MUTED }}>{OPTION_QUIZ_FLOWIN.detail}</span>
                    </button>
                    <button type="button" data-opt="customisation" aria-pressed={optCustom} style={{ ...choix(optCustom), textAlign: 'left', minHeight: 64 }} onClick={() => setOptCustom(v => !v)}>
                      <b style={{ display: 'block' }}>{optCustom ? '✓ ' : ''}{OPTION_CUSTOMISATION.nom}</b>
                      <span style={{ fontSize: 15, fontWeight: 800 }}>{OPTION_CUSTOMISATION.prix}</span>
                      <span style={{ display: 'block', fontSize: 12.5, ...MUTED }}>Couleurs, thème, jeu sur mesure</span>
                    </button>
                  </div>
                </div>
              )}
              {montre('recap') && <>
              {carFin ? <Titre t="Récapitulatif" s={commande ? 'Vous publiez, puis vous validez votre bon de commande et réglez par virement.' : 'Vous publiez : votre jeu passe en ligne.'} /> : <div style={{ fontSize: 14, fontWeight: 800, margin: '20px 0 8px' }}>Récapitulatif</div>}
              <div style={{ border: `1px solid ${C.bordure}`, borderRadius: 14, overflow: 'hidden' }}>
                {([
                  ['Opération', titreParcours],
                  ...(sa && p.id && !estSuper ? [['Pro', p.nom ?? p.id]] : []),
                  rejoindre ? ['Super event', se?.nom ?? '—'] : ['Nom', nom || '—'],
                  ...(rejoindre ? [['Nom affiché', nomCommerce || '—']] : []),
                  ...(estSuper ? [['Identifiant', slugSuperEvent(nom) || '—']] : []),
                  ['Dates', dateD ? libelleDates(dateD, dateF || null) : 'Non précisées'],
                  ['Jeu', libelleModule(moduleActif)],
                  ...(sansLots ? [] : [['Lots', lotsNommes.map(l => `${l.nom.trim()} × ${l.quantite}`).join(' · ') || '—']]),
                  ...(estSuper ? [['Pros participants', participants.length ? String(participants.length) : 'aucun pour l’instant']] : []),
                  ...(commande ? [['Offre', `${offreSel.nom} · ${offreSel.prix}`],
                    ['Options', [optQuizFlowin && `Quiz rédigé par Flowin (${prixOptionQuiz(offreAnim)})`, optCustom && `${OPTION_CUSTOMISATION.nom} (sur demande)`].filter(Boolean).join(' · ') || 'Aucune']] : []),
                  ...(!estSuper ? [['Diffusion', [diffPhysique && 'QR imprimé', diffDigital && 'lien réseaux'].filter(Boolean).join(' · ') || 'Aucune']] : []),
                  ...(qrPossibles ? [['QR tracés', `${QR_PAR_DEFAUT.length + qrBrouillons.length} (dont ${qrBrouillons.length} ajouté${qrBrouillons.length > 1 ? 's' : ''})`]] : []),
                  ...(aUnTirage ? [['Tirage', tirage.mode === 'auto' ? `Automatique le ${libelleDateTirage(localVersIso(tirage.date))}` : 'Manuel (un clic)'], ['Liste des gagnants', tirage.publier ? 'Publiée après le tirage' : 'Non publiée']] : []),
                ] as string[][]).filter(([k]) => !carFin || ['Nom', 'Dates', 'Jeu', 'Lots', 'Offre', 'Options', 'Diffusion'].indexOf(k) >= 0).map(([k, v], i) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 14px', fontSize: 13.5, background: i % 2 ? '#fff' : C.subtil }}>
                    <span style={MUTED}>{k}</span><b style={{ textAlign: 'right' }}>{v}</b>
                  </div>
                ))}
              </div>

              {envoi === 'echec' && <div style={{ fontSize: 13, color: '#B91C1C', fontWeight: 700, marginTop: 12 }}>Enregistrement impossible{erreur ? ` — ${erreur.replace(/\.+$/, '')}` : ''}. Réessayez.</div>}
              {rejoindre && visiteur && sessionVerifiee && !proSession && (
                <div data-compte-requis data-coordonnees role="region" aria-label="Vos coordonnées" style={{ border: `2px solid ${ACCENT_SUPER}`, borderRadius: 16, padding: '14px 16px', marginTop: 16, background: '#FFF7ED' }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>Dernière étape : vos coordonnées</div>
                  <div style={{ fontSize: 13, lineHeight: 1.55, marginTop: 4, marginBottom: 12 }}>
                    Flowin vous rappelle {DELAI_VALIDATION} pour valider votre participation. Vos coordonnées créent aussi votre <b>espace pro gratuit</b> pour suivre la demande. Rien n’est enregistré avant « Envoyer ma demande à Flowin ».
                  </div>
                  <Champ label="Nom de la structure *"><input data-co="nom" style={CHAMP} value={coNomEff} onChange={e => setCoNom(e.target.value)} autoComplete="organization" /></Champ>
                  <Champ label="Secteur *">
                    <select data-co="secteur" style={CHAMP} value={coSecteurEff} onChange={e => setCoSecteur(e.target.value)}>
                      <option value="">Choisir…</option>
                      {SECTEURS_PRO.map(x => <option key={x} value={x}>{x}</option>)}
                    </select>
                    <PrecisionAutre secteur={coSecteurEff} valeur={coSecteurAutreEff} onChange={setCoSecteurAutre} id="co-secteur-autre" style={{ ...CHAMP }} />
                  </Champ>
                  <Champ label="Contact (prénom et nom) *"><input data-co="contact" style={CHAMP} value={coContact} onChange={e => setCoContact(e.target.value)} autoComplete="name" /></Champ>
                  <Champ label="Email *"><input data-co="email" type="email" inputMode="email" style={CHAMP} value={coEmail} onChange={e => setCoEmail(e.target.value)} autoComplete="email" /></Champ>
                  <Champ label="Téléphone *"><input data-co="tel" type="tel" inputMode="tel" style={CHAMP} value={coTel} onChange={e => setCoTel(e.target.value)} autoComplete="tel" /></Champ>
                  <Champ label="Ville *"><input data-co="ville" style={CHAMP} value={coVilleEff} onChange={e => setCoVille(e.target.value)} autoComplete="address-level2" /></Champ>
                  <Champ label="Mot de passe de votre espace pro (8 caractères minimum) *"><input data-co="mdp" type="password" style={CHAMP} value={coMdp} onChange={e => setCoMdp(e.target.value)} autoComplete="new-password" /></Champ>
                  <Champ label="Confirmez le mot de passe *"><input data-co="mdp2" type="password" style={CHAMP} value={coMdp2} onChange={e => setCoMdp2(e.target.value)} autoComplete="new-password" /></Champ>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    Vous avez déjà un compte ?{' '}
                    <a href={`/pro/connexion?retour=${encodeURIComponent('/rejoindre?se=' + seId + '&reprise=1')}`} onClick={sauverBrouillon} style={{ color: C.accent, fontWeight: 800 }}>Me connecter</a>
                  </div>
                </div>
              )}
              {rejoindre && visiteur && proSession && (
                <div role="status" style={{ fontSize: 13, color: '#15803D', fontWeight: 700, marginTop: 14 }}>Connecté : {proSession.nom ?? 'votre compte pro'}. Votre demande partira de ce compte.</div>
              )}
              {/* Comme PremiereFois (drapeau `tente`) : pas d erreur avant toute tentative. */}
              {bloque[FIN] && tenteFin && <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 12, textAlign: 'right' }}>{bloque[FIN]}</div>}
              </>}
              {(() => {
                const publier = (
                  <button data-publier style={{ ...BTN, opacity: envoi === 'envoi' || logoManquant || (bloque[FIN] && tenteFin) ? 0.5 : 1 }} disabled={envoi === 'envoi' || logoManquant} title={logoManquant ? 'Ajoutez votre logo pour personnaliser vos billets.' : undefined} onClick={() => { if (bloque[FIN]) { setTenteFin(true); return } envoyer() }}>
                    {envoi === 'envoi' ? 'Enregistrement…'
                      : rejoindre ? (sa ? 'Rattacher au super event' : 'Envoyer ma demande à Flowin')
                      : estSuper ? 'Créer le super event'
                      : sa ? 'Créer l’animation' : 'Publier mon animation'}
                  </button>
                )
                return carFin
                  ? <>
                    {logoManquant && ecransFin[iFin] === 'recap' && <div data-logo-requis style={{ fontSize: 12.5, color: '#B45309', fontWeight: 700, marginTop: 12, textAlign: 'right' }}>Ajoutez votre logo pour personnaliser vos billets.</div>}
                    {!PAIEMENT_ACTIF && ecransFin[iFin] === 'recap' && <div data-paiement-test style={{ fontSize: 12, ...MUTED, marginTop: 8, textAlign: 'right' }}>Paiement désactivé pendant la phase de test</div>}
                    <NavCarrousel n={ecransFin.length} i={iFin} setI={setEcranFin} onAvant={precedent} dernier={publier} />
                  </>
                  : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 20 }}>
                      <button style={BTN2} onClick={precedent}>← Précédent</button>
                      {publier}
                    </div>
                  )
              })()}
            </div>
            )
          })()}
        </div>

        {/* Publication en carrousel : l'aperçu (déjà vu pendant la configuration) laisse la place à l'écran. */}
        <div className={etape === FIN && avecCommande ? 'pc-apercu-fin' : undefined}>
          <ApercuJeu module={moduleActif} eventId={stationApercu} saisie={saisie} titre="Aperçu en direct" />
        </div>
      </div>
    </div>
  )
}
