# Profil Super Admin (Flowin)
Entrée : « Flowin Event · Super Admin ». Voir aussi `COMMUN.md` (Design).

## Ce qui est propre
Le dashboard : CRM pro et utilisateurs, animations, Super Events, tirages, lots, commercial (offres, bons, factures), banques communes, outils commerciaux, contrôles.

## Règles
Deux dashboards : le Next (`/dashboard`) et le monolithe vanilla (`dashboard.html` + miroir `static/`, MD5 identique, Acorn ES2020, `var`, `indexOf`). Toute donnée à accès fermé en anonyme se charge dans le navigateur avec le jeton SA, jamais dans un composant serveur (`ERREURS.md`).

## Argent
Offres et prix affichés dans « Offres et prix » : lecture seule de `paiement.md`.

## Code
`admin/app/dashboard`, `admin/components/dashboard`, `admin/public/dashboard.html`, `admin/lib/dashboard.ts`, `saSession.ts`, `GardeSA.tsx`.

## Si ton sujet touche une rubrique
| Sujet | Rubrique à lire aussi |
|---|---|
| Factures, bons, export CRM | `paiement.md` |
| RLS, lecture anonyme, accès | `donnees-securite.md` |
| Tirage, banques de questions | `jeux-tirages.md` |
| Outils commerciaux, annonces | `prospection.md` |

## À faire et notes
État au 08/12 : `docs/claude/SITUATION-2026-12-08.md` (cause des régressions = lectures publiques fermées en base ; réparé par PR #110 et #118, fusionnées le 08/12, non vérifié connecté).
Règle : le dashboard lit tout dans le navigateur avec la session SA (ChargeurDonneesSA) ; filtre unique des vraies opérations : `operationsReelles` (lib/operations.ts).
Reste : vérif connecté (Pros, Planning, fiche NDS, CRM pro : capture demandée) ; SQL à accorder (stock des lots, recherche billet par code) ; sécurité `?pro=` et PIN lisible ; hub de recette (comptes TEST, accord) ; PR #99 à fermer (contenu fusionné). Détail : `kit/A-FAIRE.md`.
