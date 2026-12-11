# Journal des livraisons (reconstruit de `git log`, 1 987 commits au 21/11/2026)

Une ligne par livraison : date | ce qui est livré | commit(s). Détail : `git show <hash>`. Mai à octobre sont résumés par période ; novembre est détaillé. Nouvelle livraison : ajouter en tête de la section du mois.
Ce journal n'est pas une preuve de production : l'état vérifié est dans `ETAT.md`.

## Mai à octobre 2026 (résumé)
- 11/05 | Dépôt créé « Flowin v28 » : admin, landing, parcours, sql | premiers commits
- 11-21/05 | Parcours joueur branchés sur Supabase, seeds Pâques (186 joueurs), parcours par module, Next.js de bout en bout, landing en Next.js | 342 commits en mai
- 06/2026 | Super Event Nuits du Sud : parcours NDS2026 (master React v24), carte, parrainage, opt-in, CRM landing, bon de commande OPConsult / BAITA EURL, CGV éditables | 557 commits
- 24-28/06 | Supports festival : forex, A4 « jouez ici », vidéo de présentation, SVG Canva, kit digital partenaires | charte cinétique
- 07/2026 | Festival NDS 9-18 juillet ; 19-20/07 audit de comptage, clôture, tirages, billets partenaires, 6 bugs corrigés | 440 commits ; HANDOFF 19-20/07
- 08/2026 | Dashboard SA : motifs de bugs récurrents (pattern A à K), navigation, gagnants sur `tirages`, multi-super-event, `tirage_lot` contrôle la quantité | 21-31/08 ; `docs/patterns-bugs-connus.md`
- 09/2026 | Espace pro simplifié, parcours de création unique, `/rejoindre` en 4 étapes, NDS 2026 devient gabarit marque blanche « Quiz + bonus », CRM pro | 02-20/09
- 28/10-01/11 | Jeux masters, parcours de création unique pro / SA, QR permanents `/q/<code>`, tirage programmé, bon de commande v2, outils commerciaux (lien, WhatsApp, `?src=`) | `b994e0fd`, `6680c71d`, `7623bfce`
- 02-03/11 | Applications installables, mot de passe oublié pro, banques de questions par métier, animations v16 à v22 dans le super admin | `45a8f5d7`, `1450c856`
- 07/11 | Sécurité des écritures (connexion admin), pictogrammes à la place des emojis + garde-fou, couleurs bleu #3B5CC4 / orange #C2410C | `1afc69ae`, `edf442da`, `883753c2`

## 08-09 novembre : refonte et plaquettes
- 08/11 | Fichier DECISIONS, cadrage de la refonte, visite guidée Flowin (démo cliquable), plaquettes en validation, audits et veille | `e8b76d80`, `cba173b5`, `e1ed23f8`
- 09/11 | Registre des livrables ; plaquettes V3 Animation et Super Event (audits, corrections) ; argumentaire de référence ; vidéos de présentation en brouillon | `1c33e074`, `d71e67a6`, `b5babcdb`, `7f9e0cd9`
- 09/11 | Espace pro aux couleurs plaquette ; choix d'offre et virement à la publication ; demande Super Event station / sponsor ; « Être recontacté » branché CRM | `9211ecd6`, `b92833c5`, `eaae315b`, `32e1da53`

## 10 novembre : espace pro, configurateur, films v4
- 10/11 | Scénarios V2 à V4, 5 films réseaux sociaux v4 (rythme lent, versions 15 s, QR par cible) | `37911ba7`, `3d14e42d`, `0f50d800`
- 10/11 | Règles d'interface absolues, offres 445 / 990 / 110, quiz Flowin 145, bon de commande « Valider mon bon de commande », QR SEPA | `b6801446`, `88c42a83`, `11bf48dc`
- 10/11 | Configurateur pro en carrousel, import du fichier client (CSV, Excel), tickets gagnants dans le profil (offrir à un ami, rappels), caisse : billet expiré | `4bd55ea4`, `aea8a69e`, `12a2cffa`, `6d02da95`
- 10/11 | Espace pro v3 (rapport en carrousel, Hommes/Femmes, chalandise, égaliseur), QR = métrique par support, plus de violet, mode démo global `?demo=1`, page de validation sans login | `5617d00a`, `2c113413`, `33a47d59`, `5f89ff26`, `450bc57b`
- 10/11 | Fonction `notify-commande-animation` (aucun e-mail client), super admin en bleu, exception NDS sans péremption, constat Révision / Supabase | `05f828ba`, `e173d7df`, `c0188800`, `f482b0e6`

## 17 novembre : audit des 5 experts
- 17/11 | Jeux (tombola, démo sans écriture, gestes), profil /moi en 5 rubriques, carte MapLibre, cohérence app / films / plaquettes, pro et SA mobile (cartes, 44 px) | `8842ce42`, `b0ba7b1c`, `27983214`, `c3798924`, `55a07660`
- 17/11 | Rapport final d'audit et contrôle de non-régression ; coordonnées en 2 volets ; parrainage en fin de parcours et dans le profil ; connexion joueur par lien e-mail | `e292c06a`, `31c22456`, `d4607327`
- 17/11 | Films v4 : roue identique à l'app ; démo : billet de la roue montré ; étude L14 coût et tenue des e-mails ; décision 10 € HT par QR au-delà de 2 | `ab91188b`, `da714262`, `989af956`, `45153860`
- 17-18/11 | Annonces des commerces dans l'application ; modèles d'e-mails Supabase FR | `0dd3afb8`

## 18 novembre : tirage, vidéos v6, plan commercial
- 18/11 | Vidéos L3 / L4 / L5 en 9:16 et 16:9, brouillons au super admin ; storyboards v2 et v3 | `147c799b`, `2bd5a08b`, `4161f68e`, `3c20f7bf`
- 18/11 | Promesse et signature dans l'argumentaire ; plan d'action commercial par profil ; scripts de voix off ; fin L3 + voix Vivienne sur les 12 vidéos | `9caed853`, `8591354d`, `f8c1d075`, `35f53f77`
- 18/11 | Vidéo L3 v7 « Bienvenue sur Flowin » (45 s et 30 s) | `e988cba5`
- 18/11 | Tirage : test de bout en bout, un gain par joueur ; écritures fermées à anon (SQL) | `cc52bdd4`, `f09e123d`

## 19 novembre : audit promesse, sécurité, e-mails
- 19/11 | Audit promesse L3 (choix du gain, animation sur la carte) et vidéos L3 v8 (voix lente) | `0632a585`, `65a29ae9`
- 19/11 | Audit promesse L4 (scanner caméra, Super Event toujours en tirage), vidéos L4 v8, Super Event en deux phases | `3116d24f`, `b07e3e58`, `0cb9ba37`
- 19/11 | Sécurité events (plus d'upsert seed au chargement, `?demo=1`) et RLS tables (lots, super_events, qr_stations, participations, joueurs, tirages) | `b4a0e1a3`, `b8011603`
- 19/11 | E-mails par Gmail SMTP avec garde-fou 450/jour ; RLS phase 2 (SQL, `prospection.html` sous jeton SA) | `15c73d94`, `5b5b8363`
- 19/11 | Sécurité joueurs : tickets, gains, réponses, parrainage par RPC (parties A et B) ; docs « appliqué en prod » | `579b6f8e`, `6e2b0bf4`, `010b81a0`, `082c795b`
- 19/11 | Sécurité joueurs partie C (lectures par RPC) : code et SQL | `b55d4346`

## 20 novembre : E2E de production et correctifs
- 20/11 | Partie C appliquée en prod ; e-mails Gmail en service (`rappel-tickets` v3, `notify-commande-animation` v6) | `1c221393`, `6c909ddc`
- 20/11 | Décisions : assiduité = Flow ; qui lance le tirage | `ca5c22f5`, `bfff3443`, `7662ab0a`, `c8367256`
- 20/11 | Pro : listes fraîches (no-store), historique à une animation ; animation sans paiement en ligne ; `lot.html` jeton pro ; mailer Gmail sur `send-ticket-gagnant` | `f6037979`, `e419f5f5`, `04bdba19`, `d57e5a2a`
- 20/11 | SQL super_events pro orga ; `/rejoindre` no-store ; rapport E2E et SQL de nettoyage TEST | `238a2ac7`, `b3af34ae`, `eff16897`
- 20/11 | Gain immédiat sans texte de tirage ; `rappel-tickets` protégé par secret Vault (appliqué) | `fa367482`, `4aebe4e4`
- 20/11 | Notifications sur le mailer Gmail, résultat de tirage dans l'application ; Super Event créé par un pro : lots avec sa session ; rejeu E2E 5 et 7 | `1689dcf2`, `cc0c17f3`, `47854e12`

## 21 novembre
- 21/11 | `notify-bon-commande` : copie du bon signé de nouveau envoyée au signataire (comportement v2 voulu) | `b810cd56`
- 21/11 | Prompt « mémoire et agents » (version légère) | `99fc4beb`
- 21/11 | Mémoire partagée et agents dédiés : `docs/claude/`, `.claude/agents/` | ce commit
- 21/11 | Règle « mémoire à jour à chaque travail » ajoutée à CLAUDE.md (demande de Romain) | ce commit
- 21/11 | Sécurité appliquée en prod 19-20/11 (tirage, RLS lots/events/tables, RPC joueurs parties A/B/C1/C2, phases Super Event, annonces, banque intérêts) ; e-mails via Gmail (Auth + fonctions) ; nettoyage TEST-2 en attente de Romain | voir ETAT.md
- 21/11 | Équipe critique : agents critique-ergonomie, critique-innovation, critique-performance-donnees, veille-marche ; mémoires ; carnet AMELIORATIONS.md ; premier passage (16 propositions) | ce commit
- 21/11 | Contrôles automatiques niveau 2 : `scripts/controle/`, workflow `controle-qualite.yml`, rapport PDF `docs/rapports/`, `docs/claude/CONTROLES.md` | ce commit
- 21/11 | Contrôles qualité niveau 1 appliqués en prod (tables, 6 fonctions, cron 03:17 UTC), premier passage : 30 contrôles, 4 rouges (pros lisible par anon, TRUNCATE emails_compteur_jour, lot tiré au-delà du stock, tirage sans joueur) | `sql/2026-11-21-controles-qualite.sql`
- 21/11 | Agents `critique-architecture-code` et `continuite-reprise`, `PLAN-DE-REPRISE.md`, tags `prod-2026-11-21`, `sec-2026-11-20`, `email-gmail-2026-11-20` (locaux : push refusé 403) | ce commit
- 21/11 | Prompt maître v3 : alertes courtes, zone d'autonomie, pas de rapports périodiques | ce commit
- 21/11 | Sécurité `pros` : partie A en prod (4 RPC), code `bd844bdc` déployé (21 pages démo : 200, 0 non-GET, 0 erreur JS) ; partie B (drop de `pros_anon_select`) en attente de confirmation de Romain (timeout) | `sql/2026-11-21-pros-lecture-publique.sql`, `docs/SECURITE-pros-2026-11-21.md`
- 21/11 | Règle d'accès et de sécurité inscrite dans la feuille de route du Super Admin (lib/roadmap.ts) et REGLES.md | ce commit
- 23/11 | Romain recadre les priorités (fonctionnement de bout en bout, ergonomie, CRM, banques) ; nettoyage des tests non prioritaire ; stock baisse au retrait | ce commit
- 23/11 | Fuite crm_pro / crm_participants fermée (migration + code a9db7a3f) ; audits import fichier client et ergonomie ; premier passage du gardien (PR #97) ; mémoire mise à jour | ce commit
- 23/11 | CRM pro : cellules vides et infos décalées corrigées (Contact non partagé, cartes mobiles alignées, session SA expirée dite clairement) ; vérifié Playwright 390 et 1440 px en démo, 0 requête non-GET ; prod et téléphone réel NON vérifiés | ce commit
- 23/11 | Vision « clac clac boum boum » : budgets de clics par parcours (VISION-ERGONOMIE.md), maquette Super Event wow, AMEL-VIS-01 à 08 ; CRM pro corrigé (cases vides, lignes décalées, session expirée) | ce commit
- 23/11 | Lot ergonomie 1 : écran « C'est en ligne » (coche animée, confettis CSS, QR, affiche A4, partage), fin d'inscription vers le Configurateur en 1 toucher, violet retiré du code application, un seul vert de succès, cibles 44 px et police 12 px dans l'espace pro, progression stable en 4 groupes | commit lot ergonomie 1
- 23/11 | Lot ergonomie 2 : page Super Event publique en orange avec logo, éclat et carrousel des commerces ; joueur reconnu (formulaire replié, 3 cases intactes) ; ticket validé avec confettis et n° sur une ligne ; violet retiré du moteur ; /moi avec « Mes tickets » en tête et bouton bleu ; vérifié en démo 390 et 1440 px, production non vérifiée | commit lot ergonomie 2
- 23/11/2026 · Maquette lot 4 (page publique Super Event : bandeau réduit, carte centrale, carrousel de logos, repères = logos, « vous êtes ici », progression) : docs/maquette/lot4/, en attente de validation de Romain, aucun code.
- 23/11/2026 · Maquette lot 4 v2 (retour Romain : bandeau plus grand et cliquable, carte riche comme la page actuelle, moins plate) : docs/maquette/lot4/se-page-publique-v2.*, en attente de validation, aucun code.
- 24/11/2026 · Sécurité : accès public fermé sur 5 fonctions d'export (migration securite_fermer_exports_anon, retour arrière = grant). Suppression de pros_anon_select validée par Romain mais confirmation Supabase sans réponse (timeout), à relancer. Page /se/[se] codée (branche worktree, non poussée), règle jeu sur place en cours.
- 24/11/2026 · Page /se/[se] lot 4 mise en ligne (repères logo, carrousel, jeu sur place 150 m) ; audit jeux/pro/carte : 3 techno de carte (MapLibre 7 écrans, Leaflet 4), gains pro encore en maquette. tsc OK, build lu par l'agent.
- 24/11/2026 · Une seule carte : repère commun admin/components/carte/repere.ts, nds-carte et dashboard.html en MapLibre, lien carte des commerces sur /se ; non vérifié avec vrai compte SA ni iPhone.
- 24/11/2026 · Maquettes lot 5 (jeu, roue, tombola, quiz animé, stats, affiche) dans docs/maquette/lot5, en attente de validation de Romain (9 décisions dans lot5-LISEZMOI.md), aucun code.
- 24/11/2026 · Retour Romain lot 5 : validé sauf formulaire de lot complet et QR de traçabilité par support avec nombre de flashs ; lot 6 de maquettes lancé (lots, Mes QR, tableau de bord commerce). Aucun code.
- 24/11/2026 · Maquettes lot 6 (lots avec ticket en direct, Mes QR, accueil commerce, compte joueur sans mot de passe) dans docs/maquette/lot6, en attente de validation de Romain, aucun code.
- 24/11/2026 · Historique 6 mois (Notion + git) injecté dans les mémoires des 13 agents, ERREURS.md (+22), REGLES.md (+9) ; 4 points À TRANCHER (base Révision, région Supabase, prix, signature) ; pages Notion non lues : SPEC, Technique, Produit, Commercial, Suivi des tâches.
- 24/11/2026 · Décision Romain : compte joueur téléphone d'abord, rappels activés par défaut, pas d'invitation écran d'accueil ; maquette lot 6 G à simplifier avant tout code.
- 24/11/2026 · Notifications push par défaut : agent lancé (code, VAPID privée à déposer par Romain dans les secrets Supabase), non poussé.
- 24/11/2026 · Lot 3 validé, codage lancé en parallèle (inscription+rejoindre, configurateur+lots+QR, jeux animés+sons) ; maquette pixel art arcade (lot 7) lancée ; disque libéré (10 worktrees retirés, déjà publiés).
- 24/11/2026 · Rappels Web Push : migration push_abonnements appliquée, code fusionné (be7db9a2). Secret VAPID, déploiement push-envoyer et cron : à faire.
- 24/11/2026 · Maquettes lot 7 pixel arcade (quiz, roue, choix du style, sons 8 bits) livrées dans docs/maquette/lot7-pixel, en attente de validation de Romain, aucun code.
- 24/11/2026 · Lot 5 D codé et fusionné (44ec73ce) : quiz animé avec série, bonus une question par écran, roue image par image, sons Web Audio avec bouton couper ; tsc OK, démo 390 px, sons non écoutés, non vérifié en production.
- 24/11/2026 · Configurateur 4 écrans, formulaire de lot complet (aperçu ticket), Mes QR avec flashs et remplacement, affiche perso : codés et fusionnés (4 commits agent a94d67fd) ; migration lots_cessible_qr_remplacer appliquée ; texte du lot par date stocké mais non appliqué par le jeu ; non vérifié en production ni sur téléphone.
- 24/11/2026 · Lot 3 codé et fusionné (488b21ba) : inscription pro 3 écrans, rejoindre Super Event 3 écrans ; tsc, build, 20 tests OK ; aucune inscription réelle testée ; à valider : accueil des offres supprimé, choix commerce/annonceur supprimé, pack Animation non décochable.
- 24/11/2026 · Maquettes lot 7 pixel refaites en charte claire, directions A et B, sans mascotte (docs/maquette/lot7-pixel), en attente du choix de Romain, aucun code.
- 24/11/2026 · Accueil commerce en carrousel et statistiques pro codés et fusionnés (ed871cb5) ; RPC stats_pro_audience non appliquée (écran affiche Bientôt sauf flashs). Connexion joueur lien+code : code prêt dans la branche agent-a7b74f213046daf97, migration en attente de confirmation de Romain dans Supabase, NON fusionné.
- 24/11/2026 · Flowin Hub codé (admin/public/hub.html, manifeste et icône FH) : 3 accès (administrateur, pro, participant) en carrousel + démos Quiz + bonus, Tombola, Roue, Quiz solo ; vérifié en local à 390 px (aucun défilement, 0 erreur JS) ; production NON vérifiée ; démos jeux : pas de nouveau test d'écriture.
- 25/11/2026 · Structure « profils + rubriques » installée (docs/ESSENTIEL.md, docs/claude/univers/, docs/claude/kit/) ; ancien CLAUDE.md conservé dans docs/claude/ancien-CLAUDE.md ; documentation seule, aucun code touché. Sessions : voir kit/SESSIONS.md.
- 26/11/2026 · Dashboard SA Next sur téléphone : page Animations et Super Events ne débordent plus (en-tête qui s'empile, colonnes en carrousel aimanté, grilles de 4 chiffres en 2). Fichiers : app/dashboard/globals.css, events/page.tsx, super-events/page.tsx. tsc 0 erreur, build OK. Non vérifié sur vrai téléphone.
- 24/11/2026 · Audit dashboard (capture de Romain : CRM Pro 0 fiches, CRM Utilisateurs 0 joueurs) : cause = app/dashboard/layout.tsx lit joueurs et pros côté serveur avec la clé publique, lecture anonyme fermée depuis la sécurisation ; base OK (842 joueurs, 21 pros lus en tant que SA). Correctif ChargeurDonneesSA (rechargement navigateur avec jeton SA) sur branche fix/dashboard-donnees-sa ; production NON vérifiée. Constats : factures et bons_commande lisibles en anonyme, vue export_crm_animation absente (SQL 08 non appliqué), prix non modifiables (lib/reglement.ts), aucun choix de pro dans Nouvelle animation / Banques.
- 25/11/2026 · Contrats de données par profil (kit/CONTRATS-DONNEES.md) : mesures en base (RLS partout, lecture publique de factures, bons_commande, comm_config à décider, gains en tirages, points absents, clients_commerce vide). Documentation seule.
- 25/11/2026 · Pixel mis de côté ; demande d'un schéma d'organisation (dossier Flowin Event) : audit architecture lancé.
- 25/11/2026 · Audit architecture (docs/flowin-event/, verdict bon avec écarts) fusionné ; accès anon retiré sur 4 fonctions Super Event. Décisions en attente : 6 actions de ECARTS.md.
- 25/11/2026 · Correction du modèle (Super Event créé par Flowin seulement) ; EN-CLAIR.md écrit ; rien en production avant validation de Romain.
- 25/11 | Pro : règles du 25/11 (jeux, offres, grille de prix provisoire), note de transmission ; hub mis en ligne (/hub.html, propriétaire Super Admin) | branche claude/pro-regles-25-11
- 25/11 | Pro (code) : trois jeux, objectifs, curseur de durée de l'animation (Configurateur) ; tsc et build lus | branche claude/pro-regles-25-11
- 25/11/2026 · Contenu : 4 vidéos v9 (scènes à personnages des films v4 + voix Vivienne -3 %) dans admin/public/videos/v9/, sources admin/scripts/videos-v9/, dictée de Romain ajoutée à l'argumentaire ; rien déployé en catalogue, pas de 16:9 ni de version courte.
- 26/11/2026 · Contenu : 3 vidéos v10 produites (commerces, participants Super Event, organisateurs corrigée) d'après les scénarios validés par Romain ; signature pro « l'animation jeu plug and play » ; ajoutées au catalogue en brouillon ; écoute à confirmer, pas de 16:9.
- 26/11/2026 · Contenu : v9 fusionnée en prod (PR #108) et au catalogue en brouillon ; critique de la v9 (notes 5 à 7 sur 10) et scénarios v10 commerces et participants Super Event à valider, rien produit ; « tickets » et prononciation Flow in validés par Romain.
- 26/11/2026 · Contenu : v10b : 4e vidéo (participants Animation), formulations stabilisées, évaluation chiffrée dans docs/EVALUATION-videos-v10-2026-11-26.md (7 à 7,5 sur 10, estimation sans écoute) ; catalogue à jour.
- 26/11/2026 · Contenu : fin de bloc 1 vidéos ; document de correction des textes (4 vidéos) remis à Romain ; échantillons de voix ; état et plan du bloc 2 écrits dans univers/contenu.md ; PR #112 (v10b) à fusionner.
- 26/11/2026 · Contenu : vidéo commerces « version accroche » (essai, 38 s) d'après le texte de Romain du 26/11, ajoutée au catalogue en brouillon ; à confirmer : « concept innovant », « aux couleurs de votre commerce », « visibles en direct », contact affiché.
- 08/12/2026 · Réparation après la fermeture des lectures publiques : dashboard SA (toutes listes relues avec la session SA, joueurs > 1000, fiches lues directement, bandeau de reconnexion, Kanban sans tests), espace pro (gagnants/parties non écrasés, bons et factures NDS dans Mes commandes, alerte lots, scanner), œil mot de passe, Rejoindre sans super events de test. Build OK, non vérifié connecté. Situation complète : docs/claude/SITUATION-2026-12-08.md.
- 09/12/2026 · Vidéothèque /dashboard/videotheque (127 vidéos, dont les 5 v10 en attente de #114 ; Supprimer/Corbeille/Restaurer ; table SQL videos_retirees à appliquer, repli navigateur), lien de préremplissage pro (?siret=&nom= + #mdp=, rien d'écrit dans le code), démos de jeu avec les 9 logos NDS, écran mot de passe des jeux (largeurs égales, œil, reflet bleu). Vérifié en local Playwright ; aucun compte créé.
- 09/12/2026 · Hub : QR codes d'invitation pro et participant ; boutons « Voir la vidéo » (Flowin à l'inscription pro, Super Event dans Rejoindre), vidéos v10 provisoires ; demande de 2 tutos déposée pour Contenu/Design (A-FAIRE). Test local : hub, vidéos, rejoindre, 5 jeux de démo qui avancent, jeu NDS : OK ; création de compte réelle non testée.
- 09/12/2026 · Contrôle production : #118 déployée (Vercel success 08/12 23:24) ; 15 vidéos lisibles (navigateur réel) ; dashboard à 390 px sur 22 pages : aucun débordement ; zones tactiles portées à 44 px (sa-btn, puces, Copier/WhatsApp/Email/Aperçu), PR à fusionner.
- 09/12/2026 · Hub : section « Découvrir Flowin » (vidéos Animation et Super Event, lecture sur place) ; page d'inscription pro (cible du QR) : boutons « Découvrir Flowin Animation » et « Découvrir Flowin Super Event ». Testé en local (lecture et fermeture, 390 px).
- 09/12/2026 · Vidéothèque : vignette par vidéo (127, 1,5 Mo), durées en secondes, grille dense, corbeille en lot (doublons, anciennes versions v4-v8, dossier entier). Test local : 127 → 80 en deux clics.
- 2026-12-09 · SA · Vidéothèque : vidéos Nuits du Sud retirées (comptes Vence/pros), 69 vidéos Flowin rangées en 2 onglets Animation (38) / Super Event (31), par version (PR #124).
- 2026-12-09 · SA · Pros existants : admin voit tout dans l'espace d'un pro (sa session), lien d'invitation qui rattache le mot de passe à la fiche existante (sql/2026-12-09-invitation-pro.sql, à appliquer), carte Mon matériel (kit NDS par pro, Vence = kit festival).
- 2026-12-09 · SA · PR #123/#124/#125 fusionnées ; se-nds-2026 rattaché à pro-vence ; vérif prod des 9 comptes (matériel + chiffres + super event NDS) OK ; SQL invitation/vidéothèque en attente de confirmation.
- 2026-12-09 · SA · Compte unique Ville de Vence — Service événementiel (pro-vence) : stations NDS, événement, banques déplacés depuis pro-nds-2026 (devenu gabarit technique) ; organisateur voit le bilan global, les pros participants et 643 contacts (crm étendu aux super events organisés). SQL invitation/vidéothèque toujours en attente de confirmation.
- 2026-12-09 · SA · Super event NDS : joueurs et gagnants par station (RPC joueurs_station / gagnants_station, appliquées), organisateur ouvre toutes les stations, Charvolin = sponsor (partenaires.offre), pro station : matériel + gagnants dans sa participation. SQL invitation et vidéothèque appliqués.
- 2026-12-09 · SA · Son du gain rejoué au retour arrière (JouerClient) corrigé ; maquettes fin de parcours (anniversaire, consentements, carte, installation) et offres flash publiées pour validation.
- 2026-12-09 · SA · Maquettes validées (fin de parcours, profil, super event, offres flash, e-mail) consignées dans docs/claude/SPEC-maquettes-2026-12-09.md.
- 2026-12-09 · Pro · Offres flash : table + RLS (testée sur Postgres local), écran pro /pro/flash, page SA Offres flash, pastille et fiche sur la carte ; 4 PR, tsc et build OK, Playwright 390 px (réseau simulé). SQL non appliqué en production.
- 2026-12-09 · SA · Commercial › Diffusion : e-mail « Ton compte Flowin est prêt » NDS préparé (347 destinataires en base, aperçu e-mail + PDF QR par personne), envoi verrouillé ; SQL liens 30 jours écrit, NON appliqué ; aucun e-mail envoyé.
- 2026-12-10 · SA · Plan Noël et maquette du parcours commerce « Fête de fin d'année 2026 » (inscription par QR, éditeur de lot, billets, kit QR) publiés ; sujets rangés dans Pro, Jeux et tirages, Organisateur ; règle « rien de propre à un événement dans le code ».
- 2026-12-10 · SA · Pro Flowin Event et super event Fête de fin d'année 2026 créés en base ; maquette commerce v2 (9 écrans : billet réel avec logo, stock, e-mail de bienvenue, installation, espace pro).
- 2026-12-10 · SA · PR #138 (billet, installation pro, e-mail bienvenue verrouillé), #139 (stats espace pro : papier/digital, ville, stock), #140 (éditeur de lot, prix retirés) ; audit complet du Super Admin publié (4 lots).
- 2026-12-10 · Pro · Rejoindre un super event : écran Pack et prix retirés, éditeur de lot (description, conditions, quantité, plusieurs lots) et écran Mes billets (vrai billet, passé en orange hors NDS) ; lots stockés dans la colonne jsonb existante, aucun SQL ; tsc et build OK, Playwright 390 px.
- 2026-12-10 · Pro · Billet générique (orange Super Event hors se-nds-2026, titre lu de l'opération, logo commerce, conditions sans colonnes), feuille « Installe Flowin » espace pro (clés séparées), fonction notify-bienvenue-pro (code seul, garde BIENVENUE_PRO_ACTIF, non déployée). tsc + build OK, Playwright 390 px.
- 2026-12-10 · Pro · Mes super events : camemberts « D'où viennent vos joueurs » (QR papier / lien digital / parrainage, stats_qr_evenement) et « Ville » (5 villes + Autres), stock de billets par lot (en jeu / gagnés / retirés, lu avec la session) sur le bilan et la station ; tsc et build OK, Playwright 390 px sans session. Stock NON vérifié connecté.
- 2026-12-11 · SA · Audit lot 2, fiche pro : onglet Infos complet (fiche entreprise, RIB renseigné ou non, « Non renseigné »), onglet « Bons et factures » en 2e position (une ligne par opération : bon, facture, paiement ; commandes animation), « Voir son espace » en lien relatif, suppression vérifiée, nom du client cliquable dans les bons, téléphone 390 px (44 px). tsc et build OK ; RIB, commandes animation et champs privés du pro non vérifiés (pas de session SA).
- 2026-12-11 · SA · Audit Super Admin lot 3 (menu et charte) : doublons du menu retirés, couleurs de groupe charte (orange Super events, bleu Animations/Jeux), plus de violet ni de « NDS » en dur (super event par défaut lu en base, ?se=), création de partenaire sans ville imposée ; tsc et build OK, Playwright 1440 et 390 px (réseau simulé), 48 liens du menu en 200.
- 2026-12-11 · Données et sécurité · PIN caisse et statistiques joueurs fermés à l'anonyme (préparé, SQL NON appliqué) : `sql/2026-12-10-fermer-pin-et-stats-joueurs.sql` (PIN dans une table fermée `partenaires_pin`, lu par `partenaire_pin_lire` = pro propriétaire ou SA ; `pro_joueurs_stats` = pro propriétaire ou SA) testé sur PostgreSQL 16 local (application, rejeu, rollback) ; écrans adaptés pour marcher avant et après le SQL (PIN et profil des joueurs lus dans le navigateur avec la session, message si non connecté) ; tsc et build OK ; rendu navigateur et production non vérifiés.
- 2026-12-11 · SA · Hub (hub.html) : accès en grandes tuiles, super events réels en haut (Vue participant, Fiche admin), QR en vignettes nommées qui s'ouvrent en grand ; plus de lien NDS en dur.
- 2026-12-11 · SA · Audit Super Admin lot 1 (super events) : logo par super event, bandeau orange et boutons « Vue participant » / « Vue pro » / « Carte » (vignette, fiche, fiche animation), onglet « Jeu », onglet « Pros » complet, onglet « Outils » pour tous, vignettes non rognées, fiche lisible à 390 px ; tsc et build OK, Playwright 1440 et 390 px (lecture publique : pros, tirages et joueurs non vérifiés).
- 2026-12-11 · SA · Lot 1 suite (téléphone) : vrais comptes à la place de events.participants, « Jouer (démo) », QR en vignettes, vue en direct avec camemberts, « ← Retour » sur pages et fiches, accueil en tuiles ; tsc et build OK, Playwright 390 px, parcours démo NDS déroulé jusqu'aux tickets sans écriture (pros, joueurs, tirages, QR enregistrés non vérifiés : session SA simulée).
- 2026-12-11 · SA · Kanban Super Events et Animations lisible sur téléphone : 3 onglets de 44 px (ouverture sur le premier non vide), cartes pleine largeur (logo, nom entier, dates en français, état, organisateur, stations / pros / joueurs réels, « Ouvrir la fiche », grille de 13 actions dont QR) ; tableaux en cartes avec le nom en titre, vidéothèque en cartes avec lecteur plein écran, puces de dates sur une ligne, plus de texte sous 13 px ni de champ coupé sur les 48 entrées du menu ; tsc et build OK, Playwright 390 px (session SA simulée, joueurs et pros en jeu d'essai : listes réelles non vérifiées).
