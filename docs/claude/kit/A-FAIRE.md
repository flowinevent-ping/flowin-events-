# À faire : Entrée → à faire
Lu au début de chaque session, filtré sur ton entrée. Une ligne par point. Preuves et statuts : `docs/claude/ETAT.md`. Mise à jour le 25/11/2026 depuis `ETAT.md`, `JOURNAL.md` et la conversation du 24/11.

| Entrée | À faire | Statut / source |
|---|---|---|
| Participant | Espace client complet (compte, mot de passe, événements, carte, historique, invitations) | descriptif `docs/SPEC-ESPACE-CLIENT-JOUEUR.md` (PR #96) ; décisions de Romain attendues |
| Participant | Appli installable `joueur-app.html` ouvre une démo : la faire ouvrir l'espace client | à faire |
| Participant | Formulaire « Où t'envoyer ton gain ? » : la tranche d'âge est à l'étape 2 (Romain, 25/11) ; vérifier que tout champ déjà connu est prérempli | à vérifier |
| Participant | Points crédités et débités, historique | n'existe pas ; décision produit |
| Participant | RECETTE PROD 13/12 (compte TEST, données et captures dans l'agent recette-tests) : collecte OK (joueur, participation, consentement, gain, aucun doublon). À corriger : B1 profil /jouer présente un gain immédiat comme ticket de tirage (« 0 lot à retirer », « En attente de tirage ») alors que /moi montre le lot ; B2 profil /jouer rappelle mes_participations et mes_resultats_tirage 2,4 fois par seconde sans fin ; B3 onglet Partenaires affiche « [partenaires à compléter] » en production ; B4 profil affiche « [saisi] » pour un code postal vide ; B5 « Tes deux tickets sont prêts » sur un jeu à gain immédiat ; B6 /lot.html en-tête violet et « COMMERCE PARTENAIRE — » vide ; B7 joueur déjà inscrit : « Content de te revoir » puis « Reviens demain » seulement à la fin du formulaire ; aucun e-mail de gain ou de ticket n'est envoyé ; objet « Confirm Your Signup » en anglais (réglage Supabase) ; « Mes tickets : 0 » dans /moi pour 2 tickets annoncés ; 22 taps du scan au billet avec bonus (10 sans) ; étape 2 d'inscription qui défile | à corriger (moteur engine.ts, JouerClient.tsx) |
| Participant | (Romain, 09/12, test boulangerie) Fin de parcours : créer son compte « impérativement » ; écran coordonnées avec date de naissance (jour, mois, année : 3 roues) à la place de la tranche d'âge, case « rester en contact avec <commerce> et Flowin » + « données gardées chez Flowin, ni échangées ni vendues » ; écran carte des autres commerces + « Me localiser » ; écran « Plus rapide qu'une appli » (installation guidée). Maquettes : https://claude.ai/artifact/3SRRhCombwvnh9Vx6hhNm1 | maquettes VALIDÉES par Romain le 09/12 ; à construire |
| Participant | (Romain, 09/12) Après « Valider mon ticket », arrivée sur la page Partenaires sans bouton retour visible : à reproduire et corriger. Son rejoué au retour arrière (faisait croire à 2 tickets) : corrigé dans `JouerClient.tsx` (aucun double enregistrement : l'écriture se fait au clic) | son corrigé 09/12 ; retour à vérifier |
| Pro | Offres flash : table `offres_flash` (sql/2026-12-09-offres-flash.sql), écran pro `/pro/flash`, page SA `/dashboard/offres-flash`, pastille et fiche sur `/carte-commerces` | CODÉ le 09/12 (4 PR, tsc + build OK, Playwright 390 px réseau simulé) ; SQL NON appliqué en production (go de Romain à confirmer) ; vrais comptes non vérifiés |
| Participant | (de Pro, 09/12) Offres flash dans le parcours et l'appli : lire `offres_flash` (lecture publique = en ligne et dans l'horaire) avec `diffusion_parcours` (parcours, filtrer sur le `pro_id` de la station) ou `diffusion_appli` (appli / `/moi`). Aides prêtes dans `admin/lib/offresFlash.ts` (`tempsRestant`, `libelleLimite`). Ne pas modifier la table | à brancher (engine.ts, appli) |
| Pro | Choix du pro pour créer une animation ou une banque au nom d'un pro (côté SA) | à construire |
| Pro | Case roue « parraine un ami, +1 ticket » : choix côté pro à ajouter ET affichage côté joueur (`SpinClient.tsx`, `engine.ts`) pour éviter un message « perdu » trompeur | décidé le 25/11 ; partie joueur à faire par Jeux et tirages |
| Pro | Trois jeux, objectifs des jeux, curseur de durée (dates début et fin) | FAIT le 25/11 (tsc et build lus, rendu navigateur non vérifié) |
| Pro | Lots restants et utilisés par lot dans l'espace pro (l'accueil affiche déjà « X restants sur Y » pour un lot) ; attribution des tickets gagnants : la table `gains` n'est écrite par aucun code, donc vide sans bug apparent ; lecture réelle en base à faire avec l'accord de Romain | à construire / à vérifier |
| Pro | Banque de questions personnelle, modèles de départ copiés | proposition à valider |
| Paiement | Aligner le code sur la grille validée le 25/11 (`reglement.ts`, bon de commande, CGV, trigger SQL) ; facture animation ; Wero | voir `kit/NOTE-pro-vers-paiement-et-sa.md` |
| Super Admin | Rubriques Demandes de création et Demandes de participation | voir la note de transmission |
| Pro | Maquettes à valider (formule, lot, suivi des lots, Super Event, création au nom d'un pro) | publiées le 25/11, réponse de Romain attendue |
| Pro | Bouton unique « Je contacte Flowin » (WhatsApp, téléphone, e-mail, rappel) sur plaquette et création ; capture « laissez-nous votre e-mail » rangée dans le CRM en « Contacté, pas abouti » (consentement exigé, aucun envoi sans go) | décidé le 25/11, à construire |
| Paiement | Facture simple en 3 lignes (Animation, Outils d'animation commerciale, Mesure de trafic), hébergée dans le profil du pro en lecture seule (ni effaçable ni modifiable), Jeffrey CRM y puise ; un seul émetteur du numéro légal à trancher | décidé le 25/11 |
| Paiement | Relance avant la date anniversaire (modèle fixe avec logo, sans IA, à valider par Romain une fois) ; renouvellement à 990 € | décidé le 25/11 |
| Pro | Compte de test prérempli depuis le hub (données marquées TEST) ; étape paiement : message « paiement en cours de branchement, contactez Flowin » tant que `PAIEMENT_ACTIF=false` | décidé le 25/11, à construire |
| Pro | Import fichier client incomplet (attestation, adresse) | `ETAT.md` |
| Pro | Scanner caméra iPhone et Android | non vérifié |
| Pro | (de Super Admin, 09/12) Comptes NDS existants conservés : lien d'invitation « Lien de création du compte » (fiche pro SA) qui rattache le mot de passe à la fiche existante (`?invitation=`, RPC `reclamer_fiche_pro`) ; ne jamais faire créer une 2e fiche à Nook, Bergerie, Utile, Giordano, Charvolin, Carrosserie GP, Pégase. Carte « Mon matériel » (kit NDS par pro) sur l'accueil `/pro`. À garder dans tout changement du parcours pro | PR #125 fusionnée ; SQL invitation à confirmer par Romain |
| Organisateur | (de Super Admin, 09/12) `se-nds-2026` rattaché à `pro-vence` (Ville de Vence, Service Animation) comme organisateur : son espace doit montrer Nuits du Sud 2026, ses factures et le kit festival | fait en base le 09/12 ; rendu à vérifier |
| Super Admin | CRM vides : fusionner et vérifier la PR #99 | PR #99 en attente |
| Super Admin | Hub installable `hub.html` : EN LIGNE le 25/11 (adresse à enregistrer sur le téléphone : https://flowin-events.vercel.app/hub.html). Reste : rubrique « Hub et démos » dans le dashboard, compte de test à créer avec l'accord de Romain | propriétaire : entrée Super Admin |
| Super Admin | Page de visualisation et d'édition des bons de commande et factures | à construire |
| Super Admin | Demandes de rappel : alerte, page, fiche pro | PR #94 (SQL 14 appliqué le 03/11) |
| Organisateur | Phases avant / pendant à vérifier de bout en bout | non vérifié |
| Organisateur | E-mail de tirage Super Event écrit pour NDS ; lot organisateur validable par le SA seul | `ETAT.md` |
| Design | Boutons violets des pages `admin-app`, `pro-app`, `joueur-app` | à décider |
| Jeux et tirages | 16 banques communes à valider par Romain | en attente de Romain |
| Jeux et tirages | Gains : 0 ligne en base ; chercher pourquoi | audit à faire |
| Contenu / Design | **Demande de Romain (09/12)** : 2 vidéos tuto courtes, simples, directes (vertical 9:16, avec voix) : (1) « Flowin, animation et event » montrée au pro à l'inscription ; (2) « Le Super Event » montrée quand un pro veut rejoindre un super event. Arguments d'intérêt, fonctionnement pas à pas. Les boutons existent déjà (`admin/components/BoutonVideo.tsx`, constante `VIDEOS_PRESENTATION`) : remplacer seulement les chemins des fichiers (provisoire : `/videos/v10/a-com.mp4` et `/videos/v10/se-part.mp4`). | à fabriquer |
| Contenu | Écouter les 4 vidéos v10 et dire plan par plan ce qui ne va pas ; coupes 25 s ; 16:9 si voulu ; phrase « aimée » de la vidéo participants à redonner ; « 70 » peu lisible | `docs/EVALUATION-videos-v10-2026-11-26.md` |
| Paiement | SQL 08 (export CRM) non appliqué ; prix non modifiables | décisions de Romain |
| Paiement | Facturation automatique et Jeffrey CRM | feu vert attendu |
| Prospection | Page « Annonces des commerces » vide ; historique d'envois NDS 2026 | définir avec Romain |
| Données et sécurité | Factures, bons de commande et `comm_config` lisibles sans connexion | décision attendue (`CONTRATS-DONNEES.md`) |
| Données et sécurité | Retrait des gains : 190 lignes avec date, 37 avec statut retiré ; gains et se_gains vides | à vérifier |
| Données et sécurité | `pros_anon_select` : confirmation de Romain | en attente |
| Données et sécurité | Nettoyage des données TEST | bloqué |
| Automatisation | Décisions en attente (voir `AUTOMATISATION.md`) | rien construit |
| Entrée | Classer les points « à classer » | permanent |
| Pro | (de Super Admin, 10/12) Parcours « rejoindre » cible pour la Fête de fin d'année 2026 : 2 gestes seulement (inscription en flashant le QR ; lot). Ajouter l'éditeur de lot (description, conditions, quantité, plusieurs lots, valider) et l'écran « Mes billets » ; retirer tout prix (grille mise de côté par Romain). Maquette : https://claude.ai/artifact/UH4BjJtWo5ePDSKE9UKCDB | maquette à valider par Romain (6 décisions en bas de page) |
| Pro | (de Super Admin, 10/12) Import du fichier client dans le profil du pro + e-mail type au nom du commerce (logo, signature, « Venez jouer chez nous, des centaines de lots à gagner »). Aucun envoi sans go de Romain | à construire |
| Jeux et tirages | (de Super Admin, 10/12) Banque « Fête de fin d'année 2026 » sur le compte pro Flowin Event : questions simples, thèmes Noël, culture chrétienne, culinaire, anecdote régionale, histoire et actualité, participative | à rédiger |
| Jeux et tirages | (de Super Admin, 10/12) E-mail du gagnant : le texte Nuits du Sud est un cas particulier dans le code (`SE_NDS` dans `send-ticket-gagnant`). Le remplacer par un texte rangé avec chaque super event (nom, signature, couleurs) ; tester le tirage par commerce (`tirage_global = false`) | à faire |
| Organisateur | (de Super Admin, 10/12) Flowin Event a son propre compte pro et organise les super events Flowin (premier : Fête de fin d'année 2026) ; chaque commerce qui rejoint = une station | CRÉÉ en base le 10/12 (`pro-flowin-event`, `se-fin-annee-2026`, dates provisoires 14 → 31/12 que Romain corrige à la main) |
| Pro | (de Super Admin, 10/12) Maquette v2 (9 écrans) : e-mail de bienvenue au nom de l'événement (identifiant, lien direct vers l'espace, « mot de passe oublié » ; jamais le mot de passe en clair), message « Installe Flowin » côté pro qui se tait une fois « C'est déjà fait » touché (`lib/pwaInstall.ts` existe côté joueur), stock de billets (en jeu, gagnés, retirés) et nombre de joueurs QR papier / digital dans « Mes super events » | à construire après validation de Romain |
| Pro | (de Super Admin, 10/12) Billet réel `public/nds/billets-partenaires.html` : violet (interdit), logo du commerce absent quand non fourni, titre de page « Nuits du Sud » en dur : passer en orange Super Event avec le logo du commerce, titre lu dans l'opération | à faire |
| Super Admin | Audit complet du 10/12 (https://claude.ai/artifact/5Y7xF8FiRPit99TYHuYpt7) : lot 1 super events (logo, bandeau orange, boutons Jeu et Carte, pros complets, vignettes coupées `.sa-cols3`) ; lot 2 fiche pro (9 champs absents, bons/factures/paiement en clair, une seule page) ; lot 3 menu et charte (doublons Sidebar, couleurs des groupes, NDS et violet en dur, sélecteur de super event) | en attente de l'ordre choisi par Romain |
| Données et sécurité | (de Super Admin, 10/12) `partenaires.code_pin` lisible en anonyme ; `pro_joueurs_stats` exécutable en anonyme (genre, âge, ville, code postal) | SQL à écrire, accord de Romain |

## Carnet des notes ouvertes
Une note par ligne : `[Entrée] titre : texte (date)`. Statut : ouverte, répondue, fermée.
- [Entrée] Points joueur : faut-il un système de points ? À quoi servent-ils ? (25/11, ouverte)
