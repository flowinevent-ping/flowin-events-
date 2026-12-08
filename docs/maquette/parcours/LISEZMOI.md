# Maquettes jouables par profil (Design, 07/12/2026)
Un fichier HTML par profil : un téléphone jouable, la liste numérotée de toutes les pages du parcours. Aucun code d'application.

| Profil | Fichier | Lien jouable | Statut |
|---|---|---|---|
| Pro | `maquette-pro.html` | https://claude.ai/artifact/9Vb2xEtXe9D5fagqfxMV2r | à valider par Romain |
| Participant | à faire | | |
| Super Admin | à faire | | |

## Pro : contrôles (360, 390 et 430 px, mêmes chiffres aux trois largeurs)
27 pages sur 27 et 14 volets sur 14 atteints ; 57 vrais clics souris (27 cartes + parcours de bout en bout de Connexion à Mon profil) ; 249 états contrôlés et 3 394 clics explorés (chaque bouton de chaque état) ; 12 468 éléments mesurés ; police minimale 13 px ; zone tactile minimale 44 px ; 0 débordement, 0 bouton sans effet, 0 erreur.

## Pro : changé par rapport à l'application
- En-tête : flèche retour et cloche ajoutées (l'application a un bouton Menu et un fil d'Ariane, pas de cloche). Volet « Notifications » : 3 lignes reprises d'écrans existants.
- Onglets du bas : libellés à 13 px (12,5 px dans l'application).
- Tableaux (contacts, factures), kanban et camemberts : montrés en cartes et en barres.
- Pages regroupées : fiche de l'animation (7 onglets dans une page), Mes QR (liste, détail, affiche), configurateur (4 à 6 écrans dans une page).
- Aperçu du jeu côté joueur : renvoyé à la maquette Participant.

## Pro : retiré
Redirections sans écran (11 routes) ; relance par e-mail groupée et export Mailchimp (résumés en un bouton) ; écrans d'état « En attente de validation » et « Demande non validée » de la connexion ; ancien bandeau « Bienvenue » ; garantie « satisfait ou remboursé » (coupée dans le code).

## Écarts du code vus en montant la maquette (à trancher)
1. Banques communes Flowin encore affichées, alors que la règle du 25/11 dit « pas de banque commune ».
2. Aucun choix de banque bonus pour un « Quiz + bonus » écrit par le pro.
3. Le jeu s'appelle « Quiz + bonus » à la création et « Quiz » ailleurs.
4. « Changer le jeu » derrière un QR propose encore le quiz solo (retiré de la création le 25/11).
5. Écran 3 de « Rejoindre » : QR du Super Event, pas le QR de la station (la maquette lot 3 montrait celui de la station).
6. Deux oranges : #B5471E (accueil commerce, statistiques) et #C2410C (Super Event).
7. Un texte cite « Mes données → Gagnants », écran qui n'existe plus.

## Non vérifié
Rendu sur un vrai téléphone (contrôles faits dans Chromium) ; fidélité au pixel avec l'application (libellés repris du code, mise en page simplifiée) ; tous les chiffres et noms de personnes sont des exemples ; aucun prix (« [prix] »).
