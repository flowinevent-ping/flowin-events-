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
État au 09/12 (fusionnées : #123 hub, #124 vidéothèque, #125 pros existants).
- Espace d'un pro vu depuis l'admin (`/pro?pro=`) : jeton SA envoyé si aucune session pro sur l'appareil (`saDansEspacePro`, `sessionOuverte` dans `lib/supabase.ts`).
- Pros NDS existants (Nook, Bergerie, Utile, Giordano, Charvolin, Carrosserie GP, Pégase) : bouton « Lien de création du compte » sur la fiche pro, rattache le mot de passe à la fiche existante. SQL `sql/2026-12-09-invitation-pro.sql` + `videotheque.sql` : NON appliqués (confirmation Supabase sans réponse) ; à rejouer avec Romain présent.
- « Mon matériel » (kit NDS par pro, `lib/kitsPro.json`, `scripts/kitsPro.mjs`) ; Vence et compte NDS = kit festival. `se-nds-2026.pro_id = pro-vence` posé en base le 09/12.
- Vidéothèque : 69 vidéos Flowin, onglets Animation / Super Event ; vidéos NDS exclues (dans les comptes).
- Deux comptes ville : `pro-vence` (organisateur, Pâques) et `pro-nds-2026` (stations du festival, 2 537 flashs) : fusion à décider par Romain.
- Croix-Rouge : à retirer ? (Romain : « n'existe pas ») ; Cycles 963 jamais validé, vide.
Règle : le dashboard lit tout dans le navigateur avec la session SA (ChargeurDonneesSA) ; filtre des vraies opérations : `operationsReelles`. Détail : `kit/A-FAIRE.md`.
