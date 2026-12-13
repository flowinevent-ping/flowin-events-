# Installations en base à faire (état au 13/12/2026)

Le connecteur Supabase de la session Super Admin refuse toute lecture et écriture depuis le 11/12. Ces fichiers sont écrits, relus, sans risque connu ; le site a un repli (rien ne casse) tant qu'ils ne sont pas installés. Méthode à la main : Supabase, SQL Editor, coller le fichier, Run. Ordre indifférent sauf mention.

| Fichier `sql/` | Ce qu'il active | Sans lui |
|---|---|---|
| `2026-12-13-rejoindre-sans-validation.sql` | un pro active sa station de super event tout de suite (plus de validation Flowin) | la demande reste « en attente » |
| `2026-12-09-offres-flash.sql` | offres flash (table, droits, fonctions) | « Bientôt disponible », la carte appelle une fonction absente (404) |
| `2026-12-09-invitation-pro.sql` | lien « Lien de création du compte » pour les pros existants | le bouton répond « Installation en base à faire » (une partie a pu être installée le 09/12 : le fichier est répétable) |
| `2026-12-09-station-joueurs-gagnants.sql` | listes joueurs et gagnants par station | liste indisponible (déjà installé le 09/12 par la session, à vérifier) |
| `2026-12-09-liens-compte-participant.sql` | liens de connexion personnels du participant (e-mail « compte prêt ») | envoi verrouillé |
| `2026-12-10-fermer-pin-et-stats-joueurs.sql` | sécurité : PIN caisse et stats joueurs fermés à l'anonyme | PIN lisible publiquement |
| `2026-12-10-fete-fin-annee-2026.sql` | super event « Fête de fin d'année 2026 » | déjà visible dans Rejoindre (à vérifier) |
| `2026-12-09-videotheque.sql` | corbeille de la vidéothèque partagée | corbeille propre à chaque navigateur |

## Manque encore à écrire (rien n'existe)
- E-mail de gain / ticket au participant : fonction serveur (supabase/functions) + marqueur « déjà envoyé » par ticket. Texte : reprendre `mail-gagnant.js`. Expéditeur : Gmail, repli Resend (`_shared/mailer.ts`).
- Date de naissance du participant : colonne `joueurs.date_naissance` + écran « Tes coordonnées » (3 sélecteurs).
- Favoris du participant : table `joueurs_favoris (joueur_id, pro_id)`.
- Objet de l'e-mail de confirmation Supabase Auth en français (réglage dans le tableau de bord Supabase, Authentication › Email Templates).

## Nettoyage de la recette du 13/12 (comptes TEST, à faire après la dernière recette)
pro `pro-test-boulangerie-grand-jardin`, son utilisateur d'authentification et son e-mail ; event `ev-test-boulangerie-grand-jardin-u9dbj4`, lot, 6 `qr_stations`, ligne `crm_retours` « TEST Boulangerie Grand Jardin », demande de rattachement `se-fin-annee-2026` (à REFUSER, ne pas approuver) ; joueur `ab1b92eb-1621-4d08-a564-f3bbe93c1207`, sa participation `PQ-2026-3966`, son lot (id 284) et son utilisateur d'authentification `flowinevent+test-joueur-1312@gmail.com`.

## Installés le 13/12 par la session Participant
`2026-12-13-mail-participant.sql`, `2026-12-13-date-naissance.sql`, `2026-12-13-moi-participations.sql` (appliqués et vérifiés par SELECT). Fonction edge `mail-participant` déployée (sans jeton JWT, preuve de partie exigée).
