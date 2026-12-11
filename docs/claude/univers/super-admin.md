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
État au 11/12 : PR #146 FUSIONNÉE (réunit #132, #137 à #145), en ligne.
- Super events : Kanban en onglets sur téléphone, cartes au style pro (Ouvrir, 3 accès, « Plus »), fiche avec « En direct », onglet Jeu, QR en vignettes, Vue participant / Vue pro / Jouer (démo), pros cliquables. Briques : `components/dashboard/SaMobile.tsx`, `AccesSuperAdmin.tsx`, `LogoSuperEvent.tsx`.
- Fiche pro : tous les champs saisis, onglet « Bons et factures » (`BonsFacturesPro.tsx`). Menu sans doublons, couleurs de charte, plus de NDS ni de violet imposés. Accueil en carrousel, barre du bas. Hub court : 4 accès, QR en vignettes.
- Diffusion « Ton compte Flowin est prêt » (`/dashboard/diffusion-compte`) : envoi VERROUILLÉ. Super event `se-fin-annee-2026` (organisateur `pro-flowin-event`) créé le 10/12.
SQL écrits, NON appliqués (accord de Romain) : `sql/2026-12-10-fermer-pin-et-stats-joueurs.sql` (à passer maintenant que le code est en ligne), `sql/2026-12-09-liens-compte-participant.sql`.
Reste : vérification par Romain avec sa vraie session (aucun écran SA n'a été vu avec de vraies données) ; logo NDS (fichier `/nds/nds-logo.webp` absent) et logo Fêtes ; pages statiques Commandes Animation et Générer une facture non adaptées au téléphone ; 5 pages longues ; ancien `dashboard.html` (emoji, NDS en dur) ; lectures publiques à fermer (bons, factures, coordonnées partenaires, noms de gagnants dans Stock des lots) ; limiter les essais de PIN. Connecteur Supabase à réautoriser.
Règle : le dashboard lit tout dans le navigateur avec la session SA ; sur téléphone, une carte = 1 bouton Ouvrir, 3 accès au plus, le reste dans « Plus ».
