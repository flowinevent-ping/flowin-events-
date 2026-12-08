# Situation au 08/12/2026 (entrée Super Admin)

## Cause des « régressions »
Aucun code fusionné entre le 24/11 et le 08/12 n'a touché le dashboard ou l'espace pro (seulement notes, vidéos, hub ; puis la PR #110).
La cause est la **base** : la sécurisation des 07/11, 19/11, 21/11 et 23/11 a fermé la lecture publique de tables
(`joueurs`, `pros`, `commandes_animation`, `factures_animation`, `tirages`, `participations`, `visites`, `lots_stock`…).
Tous les écrans qui lisaient avec la clé publique (rendu serveur, ou pro sans session) ont reçu des listes vides, sans message.
Les correctifs existaient en brouillon (PR #99 depuis le 24/11) mais n'avaient pas été fusionnés.

Mesure faite le 08/12 avec la clé publique :
- refusées (401) : joueurs, commandes_animation, factures_animation, pros_droits_journal ;
- vides : pros, prospection, participations, tirages, crm_retours, visites, parrainage, se_gains, se_tickets, lots_stock ;
- ouvertes : events, partenaires, lots, bons_commande, factures, super_events, se_lots, qr_stations, landings.

## Réparé (branche `claude/reparation-donnees-sa-pro`, build OK, NON vérifié connecté)
Super Admin :
- toutes les listes (joueurs, pros, events, partenaires, lots) relues dans le navigateur avec la session SA ;
- joueurs lus par pages (au-delà de 1000) ;
- fiche pro / joueur lue directement si absente de la liste (fin des « introuvable ») ;
- bandeau « Se reconnecter » si la session manque, au lieu de chiffres à 0 ;
- dashboard toujours relu (plus de copie figée au build) ;
- détail d'une opération : parrainage et noms des pros relus avec la session ;
- Kanban : events et super events de test (`ev-test-*`, `se-test-*`, `pro-test-*`) retirés ; gabarit déjà retiré.
Pro :
- gagnants et parties : plus écrasés par du vide quand le pro n'a pas de session ;
- « Mes commandes et factures » : bons de commande et factures Super Event (NDS) affichés ;
- alerte « lots retirés » chargée avec la session (ne s'affichait jamais) ;
- scanner, saisie d'un code : dit « connectez-vous » au lieu d'un faux « introuvable ».
Connexions SA et Pro : bouton œil pour afficher le mot de passe.
Rejoindre un super event : super events de test retirés de la liste publique.
Déjà en ligne (PR #110, 08/12) : responsive téléphone, correctif CRM vides (#99), rangement outils, images des vidéos.

## Ce qui marche (vérifié dans le code et par lecture publique)
- Parcours joueur depuis un QR station (`/se/se-nds-2026/<station>` puis `/parcours/nds2026?ev=…`) : fonctionne en public.
- Pro NDS : voit l'opération NDS, son QR, ses bons et factures NDS (tables ouvertes).
- Rejoindre un super event : chemin principal sans lecture de table fermée ; validation SA par RPC.

## Reste à faire (décision ou accord de Romain)
1. Nuits du Sud est au statut « passé » : on ne peut plus la rejoindre et le jeu n'attribue plus de ticket (hors dates). Normal si l'édition est finie.
2. Stock des lots (`lots_stock`) : vide au rendu serveur ; visible seulement après rechargement connecté. Correctif propre = une fonction SQL (accord requis).
3. Saisie manuelle d'un code au scanner sans session : fonction SQL de recherche par code (accord requis).
4. Sécurité : l'espace pro s'ouvre avec le seul lien `?pro=<id>` ; le code PIN caisse des partenaires est lisible publiquement. À traiter (entrée Données et sécurité).
5. Un pro qui crée un super event le publie en « à venir » sans validation Flowin (règle : validation d'abord).
6. Landing `/nds` : affiche « envoyé » même si l'enregistrement échoue.
7. Son des vidéos : aucun fichier n'a de piste audio ; voix à produire (choix de Romain).
8. Hub de recette (option A) : non construit, attend l'accord pour créer des comptes TEST en production.
9. Maquette Pro 27 pages : PR #116 en brouillon, dans `docs/` (non publiée).
10. Statistiques pro : la fonction `stats_pro_audience` n'existe pas en production (écran « bientôt »).

## PR ouvertes non fusionnées
#117 hub de recette (docs), #116 maquettes jouables, #115 Jeffrey CRM, #114 vidéos commerces, #107 parcours vidéo,
#99 (contenu déjà fusionné via #110, à fermer), #97, #96, #94 demandes de rappel, #75, #74, #72 émission des tickets, #63, #59, #57.

## Ajouts du 08/12 au soir (retours de Romain sur la production)
- Fiche Super Event : vrais chiffres calculés en base (NDS : 986 parties, 617 joueurs ; gagnants et opt-in réels avec la session SA) au lieu des compteurs figés (113, 0, 0).
- Planning : vraies opérations seulement (ni démos, ni tests, ni archivées), parties réelles (NDS : 1023 sur 19 stations), titres entiers (la date passe en 2e ligne).
- Menu « boutons inactifs » : avec une fiche ouverte, le voile couvrait le menu (le 1er clic fermait seulement la fiche) et la fiche restait par-dessus la nouvelle page. Le menu reste cliquable sur ordinateur et la fiche se ferme au changement de page. Vérifié en local (Playwright, session simulée).
- Contrôle local des 39 pages du menu : toutes s'affichent, aucune erreur JavaScript.
- Reste vu dans le Planning : « htghc » (à venir, pro-nds-2026) et un 2e « Nuits du Sud 2026 » isolé (`ev-nds-2026`, hors super event, 2 parties) : données en base, à trier par Romain.
- CRM pro : code et droits en base cohérents (SA ou pro propriétaire) ; panne non reproduite sans vraie session. Capture demandée.
