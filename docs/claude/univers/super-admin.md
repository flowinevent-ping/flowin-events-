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
État au 09/12 soir (fusionnées : #123 à #128 ; SQL appliqués : invitation pros, vidéothèque, compte Vence unifié, CRM organisateur, joueurs/gagnants par station).
Architecture NDS (Romain, 09/12) : pro `pro-vence` « Ville de Vence — Service événementiel » = organisateur de `se-nds-2026` ; stations du festival (bar, caisses, écrans, tablettes, digitale) sur ce pro ; 7 pros stations de jeu (Nook, Bergerie, Utile, Giordano, Carrosserie GP, Pégase, SAFER) ; Charvolin = sponsor (`partenaires.offre = 'sponsor'`) ; `pro-nds-2026` = gabarit technique caché.
- Admin dans l'espace d'un pro (`/pro?pro=`) : jeton SA si aucune session pro (`saDansEspacePro`).
- `/pro/super` organisateur : bilan global, pros participants, sponsors, stations cliquables ; station : joueurs et gagnants (`joueurs_station`, `gagnants_station`).
- Pro station : participation, camemberts, carte, Mon matériel, ses joueurs et gagnants.
- Lien de création du compte (fiche pro SA) : rattache le mot de passe à la fiche existante.
Reste : vérification connecté par Romain (listes joueurs/gagnants, lien d'invitation pour Nook) ; « Brigade verte » et « Entrée A/B » n'existent pas comme stations en base ; Croix-Rouge et Cycles 963 laissés tels quels.
Règle : le dashboard lit tout dans le navigateur avec la session SA ; filtre des vraies opérations : `operationsReelles`. Détail : `kit/A-FAIRE.md`.
