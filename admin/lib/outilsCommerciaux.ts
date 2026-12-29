/**
 * Catalogue des outils commerciaux et marketing Flowin (Super Admin > Outils commerciaux).
 *
 * UNE seule source : chaque outil a un lien de PRODUCTION canonique (jamais une URL de preview
 * Vercel), de quoi le copier / l'envoyer / en faire un QR, et un apercu. Pour ajouter un outil :
 * ajouter une ligne ici, rien d'autre.
 * Les chemins ont ete verifies sur le disque (admin/public, admin/app) le 01/11/2026.
 */

export const BASE_PROD = 'https://flowin-events.vercel.app'

export type Public = 'participant' | 'commerce' | 'organisateur' | 'partenaire'
export type Statut = 'validé' | 'brouillon'
export type TypeOutil = 'page' | 'plaquette' | 'document' | 'video' | 'parcours' | 'scenario' | 'animation'

export interface Outil {
  id: string
  titre: string
  public: Public[]
  type: TypeOutil
  description: string
  /** Chemin sur le site de production (commence par /). */
  chemin: string
  /** Vrai quand le lien peut porter ?src=<canal> (page qui mene a l'inscription ou la mesure). */
  suivi: boolean
  /** Canal propose par defaut. */
  canalDefaut?: string
  /** Vignette (videos). */
  vignette?: string
  /** Animation video (lecteur dans le carrousel + page de lecture publique). */
  animation?: {
    format: 'vertical' | 'paysage'
    /** Fichier video (admin/public/animations/<id>.mp4). Absent du depot tant que `pret` est faux. */
    mp4: string
    /** Version courte (second MP4). */
    courte?: string
    poster?: string
    /** Vrai quand le MP4 est dans le depot ; sinon « Version de travail en préparation ». */
    pret: boolean
  }
  /** Seuls les outils explicitement valides par Romain sont partageables (copie, WhatsApp, email). */
  statut: Statut
  /** Vrai : le fichier n'est pas encore en ligne (video a venir) : ni lien, ni QR, ni apercu. */
  aVenir?: boolean
  /** Ancienne version (animations v22) : visible seulement dans le filtre « Archives animations ». */
  archive?: boolean
  /** Message WhatsApp / email d'accompagnement (court). */
  message: string
}

export const PUBLICS: { v: Public; label: string }[] = [
  { v: 'participant', label: 'Participant' },
  { v: 'commerce', label: 'Commerce' },
  { v: 'organisateur', label: 'Organisateur' },
  { v: 'partenaire', label: 'Partenaire' },
]

export const OUTILS: Outil[] = [
  { statut: 'validé', id: 'presentation-organisateur', titre: 'Présentation organisateur', public: ['organisateur'], type: 'plaquette', suivi: false,
    description: 'À faire défiler sur téléphone ou ordinateur : bénéfices, vrais écrans Nuits du Sud, rapport, QR code d’inscription.',
    chemin: '/presentation-organisateur.html',
    message: 'Bonjour, voici la présentation de Flowin Event pour votre événement :' },
  { statut: 'validé', id: 'film-v4-f1-commerce', titre: 'Film Animation · commerce', public: ['commerce'], type: 'animation', suivi: true, canalDefaut: 'video-commerce',
    description: 'Pour les commerçants : vos clients reviennent ? Fin : « Je crée mon jeu » (inscription pro).',
    chemin: '/animations/film-v4-f1-commerce.html',
    animation: { format: 'vertical', mp4: '/videos/v4/f1-commerce.mp4', courte: '/videos/v4/f1-15s.mp4', poster: '/videos/v4/f1-commerce.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'validé', id: 'film-v4-f2-participant-animation', titre: 'Film Animation · participant', public: ['participant'], type: 'animation', suivi: true, canalDefaut: 'video-participant',
    description: 'Pour les joueurs : jouer chez les commerces. Fin : « Je joue » (carte des commerces, /carte-commerces).',
    chemin: '/animations/film-v4-f2-participant-animation.html',
    animation: { format: 'vertical', mp4: '/videos/v4/f2-participant-animation.mp4', courte: '/videos/v4/f2-15s.mp4', poster: '/videos/v4/f2-participant-animation.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour jouer avec Flowin :' },
  { statut: 'validé', id: 'film-v4-f3-organisateur', titre: 'Film Super Event · organisateur', public: ['organisateur'], type: 'animation', suivi: true, canalDefaut: 'video-organisateur',
    description: 'Pour les organisateurs : votre événement mérite toute la ville. Fin : plaquette Super Event, partie organisateur.',
    chemin: '/animations/film-v4-f3-organisateur.html',
    animation: { format: 'vertical', mp4: '/videos/v4/f3-organisateur.mp4', courte: '/videos/v4/f3-15s.mp4', poster: '/videos/v4/f3-organisateur.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Super Event en vidéo :' },
  { statut: 'validé', id: 'film-v4-f4-commerce-super-event', titre: 'Film Super Event · commerce', public: ['commerce', 'partenaire'], type: 'animation', suivi: true, canalDefaut: 'video-partenaire-se',
    description: 'Pour les commerces : rejoindre un super event. Fin : demande de participation (/rejoindre).',
    chemin: '/animations/film-v4-f4-commerce-super-event.html',
    animation: { format: 'vertical', mp4: '/videos/v4/f4-commerce-super-event.mp4', courte: '/videos/v4/f4-15s.mp4', poster: '/videos/v4/f4-commerce-super-event.jpg', pret: true },
    message: 'Bonjour, découvrez comment rejoindre un Super Event Flowin :' },
  { statut: 'validé', id: 'film-v4-f5-participant-super-event', titre: 'Film Super Event · participant', public: ['participant'], type: 'animation', suivi: true, canalDefaut: 'video-participant-se',
    description: 'Pour les joueurs : le festival commence chez ton commerçant. Fin : « Je joue » (page joueur Super Event).',
    chemin: '/animations/film-v4-f5-participant-super-event.html',
    animation: { format: 'vertical', mp4: '/videos/v4/f5-participant-super-event.mp4', courte: '/videos/v4/f5-15s.mp4', poster: '/videos/v4/f5-participant-super-event.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour jouer au Super Event :' },
  /* V10 (26/11/2026) : scenarios valides par Romain (docs/SCENARIOS-videos-v10-2026-11-26.md). Brouillon jusqu'a validation. Remplacent les v9 commerces, participants Super Event, organisateurs. */
  { statut: 'brouillon', id: 'video-v10-accroche-commercants', titre: 'Vidéo v10 · Flowin Animation (commerçants, version accroche, essai)', public: ['commerce'], type: 'video', suivi: false, canalDefaut: 'video-commerce',
    description: 'Version courte et rythmée pour créer l\'envie : concept innovant, jeux, passants, fichier client, carte, offres flash, suivi des campagnes ; se termine par « Contactez-nous » (env. 38 s). Voix off, 9:16.',
    chemin: '/videos/v10/a-acc.mp4',
    animation: { format: 'vertical', mp4: '/videos/v10/a-acc.mp4', poster: '/videos/v10/a-acc.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-v10-animation-commercants', titre: 'Vidéo v10 · Flowin Animation (commerçants)', public: ['commerce'], type: 'video', suivi: false, canalDefaut: 'video-commerce',
    description: 'Un fichier client à faire grandir : capter le flux, un jeu que vous sélectionnez, des lots qui font revenir, visible sur la carte (env. 46 s). Voix off, 9:16.',
    chemin: '/videos/v10/a-com.mp4',
    animation: { format: 'vertical', mp4: '/videos/v10/a-com.mp4', poster: '/videos/v10/a-com.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-v10-animation-participants', titre: 'Vidéo v10 · Flowin Animation (participants)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-participant',
    description: 'Chez tes commerçants, promotions et jeux : une occasion de jouer, de gagner, de mieux connaître ton commerce ; tickets, carte, suis le flow (env. 31 s). Voix off, 9:16.',
    chemin: '/videos/v10/a-part.mp4',
    animation: { format: 'vertical', mp4: '/videos/v10/a-part.mp4', poster: '/videos/v10/a-part.jpg', pret: true },
    message: 'Bonjour, suis le flow et découvre ce que tu gagnes :' },
  { statut: 'brouillon', id: 'video-v10-super-event-participants', titre: 'Vidéo v10 · Flowin Super Event (participants)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-participant-se',
    description: 'Tu connais Flowin, retrouve-le à ton festival : stations-jeux, quiz, tickets, suis le flow (env. 37 s). Voix off, 9:16.',
    chemin: '/videos/v10/se-part.mp4',
    animation: { format: 'vertical', mp4: '/videos/v10/se-part.mp4', poster: '/videos/v10/se-part.jpg', pret: true },
    message: 'Bonjour, suis le flow et découvre ce que tu gagnes :' },
  { statut: 'brouillon', id: 'video-v10-super-event-organisateurs', titre: 'Vidéo v10 · Flowin Super Event (organisateurs)', public: ['organisateur'], type: 'video', suivi: false, canalDefaut: 'video-organisateur',
    description: 'Rayonnez en local avant, pendant et après votre événement : jeu, trafic, contact, chiffres utiles, réseau des commerces (env. 54 s). Voix off, 9:16.',
    chemin: '/videos/v10/se-org.mp4',
    animation: { format: 'vertical', mp4: '/videos/v10/se-org.mp4', poster: '/videos/v10/se-org.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Super Event en vidéo :' },
  /* V9 (25/11/2026) : films a personnages, voix Vivienne -3 %. Brouillon jusqu'a validation de Romain. Script : docs/SCRIPT-v9-2026-11-25.md. */
  { statut: 'brouillon', id: 'video-v9-animation-participants', titre: 'Vidéo v9 · Flowin Animation (participants, remplacée par v10)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-participant',
    description: 'Chez tes commerçants : promotions, jeux, une occasion de jouer, de gagner, de mieux connaître ton commerce (env. 33 s). Voix off, 9:16.',
    chemin: '/videos/v9/a-part.mp4',
    animation: { format: 'vertical', mp4: '/videos/v9/a-part.mp4', poster: '/videos/v9/a-part.jpg', pret: true },
    message: 'Bonjour, découvre Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-v9-animation-commercants', titre: 'Vidéo v9 · Flowin Animation (commerçants, remplacée par v10)', public: ['commerce'], type: 'video', suivi: false, canalDefaut: 'video-commerce',
    description: 'Mieux connaître votre clientèle, fichier client qui grandit, flux des passants, carte, lots qui font revenir (env. 33 s). Voix off, 9:16.',
    chemin: '/videos/v9/a-com.mp4',
    animation: { format: 'vertical', mp4: '/videos/v9/a-com.mp4', poster: '/videos/v9/a-com.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-v9-super-event-participants', titre: 'Vidéo v9 · Flowin Super Event (participants, remplacée par v10)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-participant-se',
    description: 'Tu retrouves Flowin dans ton commerce, retrouve-le à ton festival : flashe, joue, stations jeux, tickets (env. 34 s). Voix off, 9:16.',
    chemin: '/videos/v9/se-part.mp4',
    animation: { format: 'vertical', mp4: '/videos/v9/se-part.mp4', poster: '/videos/v9/se-part.jpg', pret: true },
    message: 'Bonjour, retrouve Flowin à ton festival :' },
  { statut: 'brouillon', id: 'video-v9-super-event-organisateurs', titre: 'Vidéo v9 · Flowin Super Event (organisateurs, remplacée par v10)', public: ['organisateur'], type: 'video', suivi: false, canalDefaut: 'video-organisateur',
    description: 'Rayonnez en local avant, pendant et après votre événement : jeu, trafic, contact, chiffres utiles, réseau des commerces (env. 54 s). Voix off, 9:16.',
    chemin: '/videos/v9/se-org.mp4',
    animation: { format: 'vertical', mp4: '/videos/v9/se-org.mp4', poster: '/videos/v9/se-org.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Super Event en vidéo :' },
  /* V6 (18/11/2026) : storyboards v3. Brouillon jusqu'a validation de Romain. 9:16 complet (lecteur), 16:9, coupes 30 s et 15 s (9:16). */
  { statut: 'brouillon', id: 'video-v6-l3-animation', titre: 'Vidéo v6 · Flowin Animation (commerces)', public: ['commerce'], type: 'video', suivi: false, canalDefaut: 'video-tuto-animation',
    description: 'Animez votre clientèle, publiez en quelques clics, QR par support, carte, offre flash, fichier client (env. 73 s). Sous-titres toujours à l\'écran. 16:9 : /videos/v6/l3-animation-16x9.mp4 ; 30 s : /videos/v6/l3-animation-30s.mp4 ; 15 s : /videos/v6/l3-animation-15s.mp4.',
    chemin: '/videos/v6/l3-animation-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v6/l3-animation-9x16.mp4', poster: '/videos/v6/l3-animation-9x16.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-v6-l4-super-event', titre: 'Vidéo v6 · Flowin Super Event (organisateurs)', public: ['organisateur'], type: 'video', suivi: false, canalDefaut: 'video-super-event',
    description: 'Diffusez votre événement auprès des partenaires ; avant, pendant, après ; Nuits du Sud 2026 en preuve (env. 67 s). Sous-titres toujours à l\'écran. 16:9 : /videos/v6/l4-super-event-16x9.mp4 ; 30 s : /videos/v6/l4-super-event-30s.mp4 ; 15 s : /videos/v6/l4-super-event-15s.mp4.',
    chemin: '/videos/v6/l4-super-event-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v6/l4-super-event-9x16.mp4', poster: '/videos/v6/l4-super-event-9x16.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Super Event en vidéo :' },
  { statut: 'brouillon', id: 'video-v6-l5se-participant', titre: 'Vidéo v6 · Super Event (participants)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-participant-se',
    description: 'Gagne tes places, joue chez les commerces partenaires, gain immédiat ou grand tirage (env. 44 s). Sous-titres toujours à l\'écran. 16:9 : /videos/v6/l5se-participant-16x9.mp4 ; 30 s : /videos/v6/l5se-participant-30s.mp4 ; 15 s : /videos/v6/l5se-participant-15s.mp4.',
    chemin: '/videos/v6/l5se-participant-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v6/l5se-participant-9x16.mp4', poster: '/videos/v6/l5se-participant-9x16.jpg', pret: true },
    message: 'Bonjour, gagne tes places pour l\'événement :' },
  /* V5 (17/11/2026) : registre L3, L4, L5. Brouillon jusqu'a validation de Romain. Deux formats : 9:16 (lecteur) et 16:9 (fichier *-16x9.mp4). */
  { statut: 'brouillon', id: 'video-l3-animation-tuto', titre: 'Vidéo Flowin Animation · présentation et tuto (v5, remplacée par v6)', public: ['commerce'], type: 'video', suivi: false, canalDefaut: 'video-tuto-animation',
    description: 'Mi-présentation, mi-tuto (63 s) : publier en quelques clics, les clients flashent et jouent, suivi par support, fichier client. Écrans réels de l\'app. 16:9 : /videos/v5/l3-animation-16x9.mp4.',
    chemin: '/videos/v5/l3-animation-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v5/l3-animation-9x16.mp4', poster: '/videos/v5/l3-animation-9x16.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Animation en vidéo :' },
  { statut: 'brouillon', id: 'video-l4-super-event', titre: 'Vidéo Flowin Super Event · présentation (v5, remplacée par v6)', public: ['organisateur', 'commerce'], type: 'video', suivi: false, canalDefaut: 'video-super-event',
    description: 'La super diffusion locale (64 s) : organisateur et commerces, avant, pendant, après ; Nuits du Sud 2026 en exemple. 16:9 : /videos/v5/l4-super-event-16x9.mp4.',
    chemin: '/videos/v5/l4-super-event-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v5/l4-super-event-9x16.mp4', poster: '/videos/v5/l4-super-event-9x16.jpg', pret: true },
    message: 'Bonjour, découvrez Flowin Super Event en vidéo :' },
  { statut: 'brouillon', id: 'video-l5-vision-utilisateur', titre: 'Vidéo vision utilisateur (participant)', public: ['participant'], type: 'video', suivi: false, canalDefaut: 'video-vision-utilisateur',
    description: 'Le parcours vu par le participant (49 s) : flasher, jouer, rester en contact, billet, profil, parrainage, carte Autour de moi, Super Event. 16:9 : /videos/v5/l5-utilisateur-16x9.mp4.',
    chemin: '/videos/v5/l5-utilisateur-9x16.mp4',
    animation: { format: 'vertical', mp4: '/videos/v5/l5-utilisateur-9x16.mp4', poster: '/videos/v5/l5-utilisateur-9x16.jpg', pret: true },
    message: 'Bonjour, découvrez comment participer à Flowin :' },
  { statut: 'brouillon', id: 'film-participant', titre: 'Film participant (scénarisé)', public: ['commerce', 'organisateur'], type: 'video', suivi: false,
    description: 'Flashe, joue, gagne, reviens : le jeu vu par le participant (34 s).',
    chemin: '/videos/flowin-film-participant.mp4',
    message: 'Bonjour, voici comment vos clients jouent avec Flowin :' },
  { statut: 'brouillon', id: 'film-pro', titre: 'Film pro (scénarisé)', public: ['commerce'], type: 'video', suivi: false,
    description: 'De l’inscription aux rapports : le parcours du commerçant mis en scène (40 s).',
    chemin: '/videos/flowin-film-pro.mp4',
    message: 'Bonjour, voici comment créer votre jeu Flowin :' },
  { statut: 'validé', id: 'video-animation-v3', titre: 'Vidéo Flowin Animation (présentation)', public: ['commerce'], type: 'video', suivi: false,
    description: 'Présentation animée de Flowin Animation, format vertical (27 s).',
    chemin: '/videos/flowin-animation-presentation.mp4',
    message: 'Bonjour, découvrez Flowin Animation en 30 secondes :' },
  { statut: 'validé', id: 'video-super-event-v3', titre: 'Vidéo Flowin Super Event (présentation)', public: ['organisateur', 'commerce'], type: 'video', suivi: false,
    description: 'La super diffusion locale de votre événement, format vertical (27 s).',
    chemin: '/videos/flowin-super-event-presentation.mp4',
    message: 'Bonjour, découvrez Flowin Super Event en 30 secondes :' },
  { statut: 'validé', id: 'video-parcours-commercant', titre: 'Vidéo parcours commerçant', public: ['commerce'], type: 'video', suivi: false,
    description: 'Le parcours vu par le commerçant : inscription, jeu, lots, publication, QR, rapports, super event (35 s).',
    chemin: '/videos/flowin-parcours-commercant.mp4',
    message: 'Bonjour, voici comment on crée son jeu Flowin :' },
  { statut: 'brouillon', id: 'validation-hub', titre: 'Page de validation (tout ce qui est livré)', public: ['commerce', 'organisateur', 'partenaire'], type: 'page', suivi: false,
    description: 'Consultation sans login : plaquettes, films, parcours pro, joueur, Super Event, carte, captures.',
    chemin: '/validation/index.html',
    message: 'Bonjour, voici la page de validation :' },
  { statut: 'validé', id: 'maquette-cliquable', titre: 'Maquette cliquable (mode démo)', public: ['commerce', 'organisateur', 'partenaire'], type: 'page', suivi: false,
    description: 'La vraie application en mode démo : tous les parcours (pro, joueur, Super Event) sans rien saisir, rien n’est enregistré.',
    chemin: '/validation/index.html#maquette',
    message: 'Bonjour, voici la maquette cliquable de Flowin :' },
  { statut: 'validé', id: 'plaquette-animation-v3', titre: 'Plaquette Flowin Animation V3', public: ['commerce'], type: 'plaquette', suivi: true,
    description: 'Présentation Flowin Animation (V3) : jeux, quiz, QR par support, fichier client, offres, inscription.',
    chemin: '/validation/plaquette-animation-v3.html',
    message: 'Bonjour, voici la présentation de Flowin Animation pour votre commerce :' },
  { statut: 'validé', id: 'plaquette-super-event-v3', titre: 'Plaquette Flowin Super Event V3', public: ['organisateur', 'commerce'], type: 'plaquette', suivi: true,
    description: 'La super diffusion locale de votre événement (V3) : avant, pendant, après, formules, contact.',
    chemin: '/validation/plaquette-super-event-v3.html',
    message: 'Bonjour, voici la présentation de Flowin Super Event :' },
  { statut: 'validé', id: 'plaquette-animation', titre: 'Plaquette Animation magasin (V2)', public: ['commerce'], type: 'plaquette', suivi: true,
    description: 'L’offre Animation pour un commerce : formules, prix, bouton « je m’inscris ».',
    chemin: '/plaquette-animation-magasin.html',
    message: 'Bonjour, voici la présentation de Flowin Animation pour votre magasin :' },
  { statut: 'validé', id: 'premiere-fois', titre: 'Inscription pro « Ma première fois »', public: ['commerce'], type: 'parcours', suivi: true,
    description: 'Création de l’espace pro en quelques minutes (SIRET, activité, points de vente, compte).',
    chemin: '/pro/premiere-fois',
    message: 'Bonjour, pour créer votre espace Flowin, c’est ici (quelques minutes) :' },
  { statut: 'validé', id: 'visite-guidee', titre: 'Visite guidée Flowin', public: ['commerce', 'organisateur'], type: 'parcours', suivi: false,
    description: 'Démo cliquable sans compte : parcours commerçant, organisateur et joueur (données fictives).',
    chemin: '/visite-guidee/index.html',
    message: 'Bonjour, découvrez Flowin en quelques clics, sans créer de compte :' },
  { statut: 'validé', id: 'bon-commande-animation', titre: 'Bon de commande Animation', public: ['commerce'], type: 'document', suivi: true,
    description: 'Bon de commande en ligne, signature et paiement.',
    chemin: '/bon-commande-animation.html',
    message: 'Bonjour, voici votre bon de commande Flowin Animation :' },
  { statut: 'validé', id: 'cgv-animation', titre: 'CGV Animation magasin', public: ['commerce'], type: 'document', suivi: false,
    description: 'Conditions générales de vente de l’offre Animation.',
    chemin: '/cgv-animation-magasin.html',
    message: 'Bonjour, voici les conditions générales de Flowin Animation :' },
  { statut: 'brouillon', id: 'prospection', titre: 'Page de prospection', public: ['commerce', 'partenaire'], type: 'page', suivi: false,
    description: 'Présentation de prospection : argumentaire visuel pour un premier contact.',
    chemin: '/prospection.html',
    message: 'Bonjour, voici une présentation de Flowin :' },
  { statut: 'brouillon', id: 'landing-flowin', titre: 'Landing Flowin', public: ['commerce', 'organisateur'], type: 'page', suivi: true,
    description: 'Page d’accueil publique Flowin.',
    chemin: '/landing',
    message: 'Bonjour, découvrez Flowin, la plateforme de jeux pour vos événements :' },
  /* REGRESSION 10/11 : la plaquette Super Event V2 publique (/plaquette-super-event.html) n etait plus atteignable depuis le catalogue. */
  { statut: 'validé', id: 'plaquette-super-event-v2', titre: 'Plaquette Flowin Super Event V2', public: ['organisateur', 'commerce'], type: 'plaquette', suivi: true,
    description: 'Version publique V2 de la plaquette Super Event (avant la V3).',
    chemin: '/plaquette-super-event.html',
    message: 'Bonjour, voici la présentation de Flowin Super Event :' },
  { statut: 'validé', id: 'plaquette-super-event', titre: 'Plaquette Event & Super Event', public: ['organisateur'], type: 'plaquette', suivi: true,
    description: 'Les formats Event et Super Event pour les organisateurs.',
    chemin: '/plaquette-nds.html',
    message: 'Bonjour, voici la présentation des formats Event et Super Event Flowin :' },
  { statut: 'brouillon', id: 'super-event-pro', titre: 'Le Super Event Flowin', public: ['organisateur'], type: 'page', suivi: false,
    description: 'Le jeu qui continue chez les commerçants : présentation pour organisateurs.',
    chemin: '/nds-super-event-pro.html',
    message: 'Bonjour, voici le principe du Super Event Flowin :' },
  { statut: 'brouillon', id: 'nds-pro', titre: 'NDS Pro (présentation)', public: ['organisateur'], type: 'page', suivi: false,
    description: 'Présentation de l’espace pro Nuits du Sud.',
    chemin: '/nds-pro.html',
    message: 'Bonjour, voici la présentation de l’espace pro Nuits du Sud :' },
  { statut: 'brouillon', id: 'pitch-nds', titre: 'Pitch NDS (argumentaire téléphonique)', public: ['partenaire'], type: 'page', suivi: false,
    description: 'Argumentaire pour appeler les partenaires Nuits du Sud 2026.',
    chemin: '/pitch-nds.html',
    message: 'Bonjour, voici l’argumentaire Nuits du Sud 2026 :' },
  { statut: 'brouillon', id: 'partenaire-presentation', titre: 'Jeu RSE NDS — présentation partenaire', public: ['partenaire'], type: 'plaquette', suivi: false,
    description: 'Présentation du jeu pour les partenaires de Nuits du Sud.',
    chemin: '/nds-partenaire-presentation.html',
    message: 'Bonjour, voici la présentation du jeu Nuits du Sud pour nos partenaires :' },
  { statut: 'brouillon', id: 'flowin-partenaire', titre: 'Flowin partenaire', public: ['partenaire'], type: 'plaquette', suivi: false,
    description: 'Présentation partenaire (version Flowin).',
    chemin: '/flowin-partenaire-presentation.html',
    message: 'Bonjour, voici la présentation Flowin pour les partenaires :' },
  { statut: 'brouillon', id: 'kit-digital', titre: 'Kit digital partenaires NDS', public: ['partenaire'], type: 'document', suivi: false,
    description: 'Dossiers par partenaire : visuels, QR, vidéos.',
    chemin: '/nds/kit-digital/index.html',
    message: 'Bonjour, voici votre kit digital Nuits du Sud :' },
  { statut: 'brouillon', id: 'demos', titre: 'Démos Flowin × NDS', public: ['commerce', 'partenaire'], type: 'page', suivi: false,
    description: 'Accès aux démos des jeux.',
    chemin: '/demos.html',
    message: 'Bonjour, voici les démos Flowin :' },
  { statut: 'brouillon', id: 'storyboard-commerce', titre: 'Scénario vidéo commerçants (v16, 38 s, à valider)', public: ['commerce'], type: 'scenario', suivi: false,
    description: 'Storyboard v16 de la vidéo Flowin Animation pour les commerçants : le jeu, 4 bénéfices, les supports, QR « Je crée mon jeu ».',
    chemin: '/storyboards-video/v16-animation-commercants.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', id: 'storyboard-organisateur', titre: 'Scénario vidéo organisateurs (v16, 47 s, à valider)', public: ['organisateur'], type: 'scenario', suivi: false,
    description: 'Storyboard v16 de la vidéo Flowin Super Event pour organisateurs et associations de commerçants. Fin : prendre rendez-vous.',
    chemin: '/storyboards-video/v16-super-event-organisateurs.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', id: 'storyboard-partenaire', titre: 'Scénario vidéo partenaires (v16, 32 s, à valider)', public: ['partenaire'], type: 'scenario', suivi: false,
    description: 'Storyboard v16 de la vidéo Flowin Super Event pour les commerces station jeu. QR vers /rejoindre.',
    chemin: '/storyboards-video/v16-super-event-partenaires.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', id: 'storyboard-joueur', titre: 'Scénario vidéo joueur générique (v16, 22 s, à valider)', public: ['commerce', 'partenaire'], type: 'scenario', suivi: false,
    description: 'Gabarit vidéo joueur « Flashe. Joue. Gagne. » avec exemple neutre ; QR de l’animation à insérer.',
    chemin: '/storyboards-video/v16-joueur-generique.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', id: 'video-nds-partenaire', titre: 'Vidéo NDS partenaires (16:9)', public: ['partenaire'], type: 'video', suivi: false,
    description: 'Vidéo partenaires Nuits du Sud 2026, format horizontal.',
    chemin: '/nds/kit-digital/nds/nds-partenaire-16x9.mp4',
    message: 'Bonjour, voici la vidéo partenaires Nuits du Sud 2026 :' },
  { statut: 'brouillon', id: 'landing-nds', titre: 'Landing NDS', public: ['partenaire'], type: 'page', suivi: false,
    description: 'Page publique Nuits du Sud 2026.',
    chemin: '/nds',
    message: 'Bonjour, voici la page Nuits du Sud 2026 :' },
  { statut: 'brouillon', id: 'pro-connexion', titre: 'Pro (connexion)', public: ['commerce'], type: 'page', suivi: false,
    description: 'Connexion à l’espace pro.',
    chemin: '/pro',
    message: 'Bonjour, voici l’accès à votre espace pro Flowin :' },
  { statut: 'brouillon', id: 'pro-nds-live', titre: 'Pro NDS live', public: ['partenaire'], type: 'page', suivi: false,
    description: 'Suivi en direct pour les partenaires NDS.',
    chemin: '/pro-nds-live.html',
    message: 'Bonjour, voici votre suivi en direct :' },
  { statut: 'brouillon', id: 'carte', titre: 'Carte de visite Romain Collin', public: ['commerce', 'organisateur', 'partenaire'], type: 'page', suivi: false,
    description: 'Carte de visite numérique de Romain Collin (OPConsult · Flowin) : coordonnées à enregistrer.',
    chemin: '/carte.html',
    message: 'Bonjour, voici ma carte de visite :' },
  /* REGRESSION 10/11 : les scenarios v14 avaient ete retires du catalogue (remplaces par v16) et leurs
     fichiers supprimes. Restaures en archive (filtre « Archives »), rien ne disparait. */
  { statut: 'brouillon', archive: true, id: 'storyboard-commerce-v14', titre: 'Archive v14 · Scénario vidéo commerçants', public: ['commerce'], type: 'scenario', suivi: false,
    description: 'Storyboard v14 de la vidéo Flowin Animation pour les commerçants (version précédente).',
    chemin: '/storyboards-video/v14-animation-commercants.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', archive: true, id: 'storyboard-organisateur-v14', titre: 'Archive v14 · Scénario vidéo organisateurs', public: ['organisateur'], type: 'scenario', suivi: false,
    description: 'Storyboard v14 de la vidéo Super Event pour organisateurs, collectivités et festivals (version précédente).',
    chemin: '/storyboards-video/v14-super-event-organisateurs.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'brouillon', archive: true, id: 'storyboard-partenaire-v14', titre: 'Archive v14 · Scénario vidéo partenaires', public: ['partenaire'], type: 'scenario', suivi: false,
    description: 'Storyboard v14 de la vidéo Super Event pour commerces et partenaires (version précédente).',
    chemin: '/storyboards-video/v14-super-event-partenaires.html',
    message: 'Scénario vidéo à valider (ne pas diffuser) :' },
  { statut: 'validé', id: 'anim-participant-commerces', titre: 'Animation v22 · Animation participant (chez les commerces)', public: ['participant'], type: 'animation', suivi: true, canalDefaut: 'video-participant',
    description: 'Vidéo de présentation pour les participants : jouer chez les commerces du quartier.',
    chemin: '/animations/anim-participant-commerces.html',
    animation: { format: 'vertical', mp4: '/animations/anim-participant-commerces.mp4', courte: '/animations/anim-participant-commerces-courte.mp4', poster: '/animations/anim-participant-commerces.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour comprendre Flowin :' },
  { statut: 'validé', id: 'anim-commerce-plug-play', titre: 'Animation v22 · Animation commerce : Flowin, animation Plug & Play', public: ['commerce'], type: 'animation', suivi: true, canalDefaut: 'video-commerce',
    description: 'Vidéo de présentation pour les commerçants : Flowin, l’animation Plug & Play.',
    chemin: '/animations/anim-commerce-plug-play.html',
    animation: { format: 'vertical', mp4: '/animations/anim-commerce-plug-play.mp4', courte: '/animations/anim-commerce-plug-play-courte.mp4', poster: '/animations/anim-commerce-plug-play.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour comprendre Flowin :' },
  { statut: 'validé', id: 'anim-participant-super-event', titre: 'Animation v22 · Animation participant super event', public: ['participant'], type: 'animation', suivi: true, canalDefaut: 'video-participant-se',
    description: 'Vidéo de présentation pour les participants d’un super event.',
    chemin: '/animations/anim-participant-super-event.html',
    animation: { format: 'vertical', mp4: '/animations/anim-participant-super-event.mp4', courte: '/animations/anim-participant-super-event-courte.mp4', poster: '/animations/anim-participant-super-event.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour comprendre Flowin :' },
  { statut: 'validé', id: 'anim-organisateur', titre: 'Animation v22 · Animation organisateur', public: ['organisateur'], type: 'animation', suivi: true, canalDefaut: 'video-organisateur',
    description: 'Vidéo de présentation pour les organisateurs de festival.',
    chemin: '/animations/anim-organisateur.html',
    animation: { format: 'vertical', mp4: '/animations/anim-organisateur.mp4', courte: '/animations/anim-organisateur-courte.mp4', poster: '/animations/anim-organisateur.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour comprendre Flowin :' },
  { statut: 'validé', id: 'anim-commerces-sponsors', titre: 'Animation v22 · Animation commerces et sponsors (rejoindre un super event)', public: ['partenaire'], type: 'animation', suivi: true, canalDefaut: 'video-partenaire-se',
    description: 'Vidéo de présentation pour les commerces et sponsors qui rejoignent un super event.',
    chemin: '/animations/anim-commerces-sponsors.html',
    animation: { format: 'vertical', mp4: '/animations/anim-commerces-sponsors.mp4', courte: '/animations/anim-commerces-sponsors-courte.mp4', poster: '/animations/anim-commerces-sponsors.jpg', pret: true },
    message: 'Bonjour, une courte vidéo pour comprendre Flowin :' },
]

/** Lien de production complet (jamais d'URL de preview). */
export function urlProd(o: Outil): string {
  if (!o.chemin) return ''
  return BASE_PROD + o.chemin
}

/** Liens WhatsApp / email : messages courts, lien en fin de texte. */
export function lienWhatsApp(message: string, url: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(`${message} ${url}`)
}
export function lienEmail(titre: string, message: string, url: string): string {
  return 'mailto:?subject=' + encodeURIComponent(`Flowin : ${titre}`)
    + '&body=' + encodeURIComponent(`${message}\n\n${url}\n\nL’équipe Flowin`)
}

/** Ce que Romain demande mais qui n'existe pas encore (affiché en bas de page, aucun faux lien). */
export const OUTILS_MANQUANTS: { titre: string; public: Public; note: string }[] = [
  { titre: 'CGV Super Event / Event', public: 'organisateur', note: 'CGV de l’offre organisateur hors Nuits du Sud : à rédiger.' },
  { titre: 'Bon de commande organisateur', public: 'organisateur', note: 'Seul le bon NDS existe : un bon générique reste à construire.' },
  { titre: 'Vidéo organisateurs et partenaires : version finale', public: 'organisateur', note: 'Les 3 scénarios v14 sont à valider ; les MP4 ne seront produits qu’après.' },
  { titre: 'Email de présentation prêt à l’emploi', public: 'commerce', note: 'Modèle d’email avec pièce jointe : à rédiger avec Florine.' },
]

/* ── Validation par le Super Admin (depuis l'aperçu) ─────────────────────────
   Aucune table existante ne porte ce statut : stockage LOCAL au navigateur du Super Admin
   (localStorage), sans SQL. Limite connue : la validation n'est pas partagee entre appareils ;
   le statut de reference reste celui du catalogue ci-dessus. */
export const CLE_VALIDES = 'flowin_outils_valides'

export function lireValides(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CLE_VALIDES) ?? '[]')
    return Array.isArray(v) ? v.filter((x: unknown) => typeof x === 'string') : []
  } catch { return [] }
}
export function ecrireValides(ids: string[]): void {
  try { window.localStorage.setItem(CLE_VALIDES, JSON.stringify(ids)) } catch { /* ignore */ }
}
