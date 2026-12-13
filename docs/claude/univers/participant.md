# Profil Participant (le joueur)
Entrée : « Flowin Event · Participant ». Voir aussi `COMMUN.md` (Design).

## Ce qui est propre
Il scanne un QR (animation ou Super Event), joue, reçoit un ticket ou un lot, le retrouve dans son profil `/moi`, peut l'offrir à un ami, parraine à la fin du parcours.

## Règles
Consentement : 3 cases, aucune cochée par défaut (`docs/claude/REGLES.md`, rubrique Données). Rappels de ticket 1 mois, 15 jours, 48 h. Le jeu prend les couleurs du commerçant. Messages : un e-mail de gain ou de ticket est envoyé au participant (décision du 13/12, à construire) ; toute campagne d'e-mails (« ton compte est prêt ») n'est envoyée que sur le go explicite de Romain ; pas de SMS.

### Décisions du 13/12/2026 (Romain, maquettes https://claude.ai/artifact/3SRRhCombwvnh9Vx6hhNm1)
- **Fin de parcours** : après « Valider mon ticket », écran de coordonnées avec **date de naissance en 3 sélecteurs** (jour, mois, année) à la place de la tranche d'âge, case de contact avec le commerce et Flowin, mention « données ni échangées ni vendues » ; **le participant crée son compte** et son ticket est **rangé dans son profil** ; puis carte des commerces avec « Me localiser », puis installation guidée (« plus rapide qu'une appli »). Retour arrière : jamais de son ni de double enregistrement.
- **Un gain immédiat n'est jamais présenté comme un ticket de tirage** (profil du jeu : « lot à retirer »).
- **Profil** : mes tickets en jeu et mes billets gagnants rangés par catégorie et expiration, super events autour de moi, carte des commerces, offres flash, **mes commerces préférés** (cœur ; le participant reste en contact avec le commerce).
- **Découvre le super event** : position ou ville, super events en cours (Vence), carte des stations, fiche station (à pied, en voiture, Google Maps, Waze).
- **Offres flash** : offre à durée limitée avec **compte à rebours** sur la fiche du commerce ; **alerte** (notification puis écran « Offre flash en direct ») quand un commerce favori lance une offre.
- Jamais de placeholder visible au public (« [saisi] », « [partenaires à compléter] »).

## Argent
Aucun prix côté participant. Pour tout montant : `paiement.md`.

## Code
`admin/app/jouer`, `moi`, `parcours`, `q`, `r`, `se`, `nds` (archive) ; `admin/components/joueur`, `masters`, `parcours` ; `admin/lib/masters/`, `moiTicketsGains.ts`, `parrainage.ts`.

## Si ton sujet touche une rubrique
| Sujet | Rubrique à lire aussi |
|---|---|
| Jeu, ticket, tirage, banque de questions | `jeux-tirages.md` |
| Consentement, données, mineurs | `donnees-securite.md` |
| Style, écrans, animations | `COMMUN.md` (Design) |
| Texte, argumentaire | `contenu.md` |

## À faire et notes
Espace client complet (compte, mot de passe, événements en cours, carte, historique, invitations) : descriptif `docs/SPEC-ESPACE-CLIENT-JOUEUR.md` (PR #96, non fusionnée). Points crédités / débités : n'existent pas. Appli installable `joueur-app.html` : pointe vers une démo, à corriger. Détail : `kit/A-FAIRE.md`.
Contrat de données (conservé, isolé, tracé) : `kit/CONTRATS-DONNEES.md`, section Participant.
