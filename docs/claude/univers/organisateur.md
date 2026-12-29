# Profil Organisateur (Super Event)
Entrée : « Flowin Event · Organisateur ». Voir aussi `COMMUN.md` (Design).

## Ce qui est propre
Il crée un Super Event, fixe ses lots, accepte ou invite des stations (commerces), suit la carte et les passages. Le tirage est piloté par Flowin, pas par lui.

## Règles
Super Event = toujours tirage au sort, pas de gain immédiat ni de roue. Deux phases (avant, pendant). Pas de prix public : sur étude. Les partenaires diffusent l'événement, ils ne le financent jamais.

## Argent
Aucun prix public. Étude au cas par cas : `paiement.md`.

## Code
`admin/app/se`, `rejoindre`, `sponsor`, `admin/components/creation/ParcoursCreation.tsx`, `admin/lib/superEventPhases.ts`, `components/dashboard/TirageSuperEvent.tsx`.

## Si ton sujet touche une rubrique
| Sujet | Rubrique à lire aussi |
|---|---|
| Tirage, lots, tickets | `jeux-tirages.md` |
| Plaquette Super Event, vidéo | `contenu.md` |
| Participants, consentement | `donnees-securite.md` |

## À faire et notes
Présentation à montrer à un organisateur : `/presentation-organisateur.html` (29/12, 10 cartes, mobile et ordinateur), à valider par Romain. Base : `nds-parcours-client.html`. La plaquette `/plaquette-super-event.html` est rejetée par Romain (pas assez simple, hors charte du jeu).
Deux phases non vérifiées de bout en bout. Lot organisateur validable par le SA seul. E-mail de tirage Super Event encore écrit pour NDS. Détail : `kit/A-FAIRE.md`.
