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
État au 09/12 soir, bloc 2. NDS : `pro-vence` (Ville de Vence) organise `se-nds-2026` ; 7 pros stations ; Charvolin sponsor ; `pro-nds-2026` gabarit caché. Joueurs/gagnants par station, lien d'invitation pro, CRM organisateur : en place (#123 à #128).
**Diffusion (Commercial › Diffusion, `/dashboard/diffusion-compte`)** : e-mail « <Prénom>, ton compte Flowin est prêt » + PDF personnel avec QR (maquette E validée).
- Destinataires : `crm_pro('pro-vence')` lu avec la session SA ; retenus = e-mail valide + consentement, hors tests (`estTest`) et doublons. En base le 09/12 : 643 contacts, 347 retenus, 0 test.
- Aperçu e-mail et PDF par destinataire ; lien d'exemple `?j=apercu` tant que l'envoi n'a pas eu lieu.
- Bouton d'envoi VERROUILLÉ. Reste, sur le go de Romain seulement : appliquer `sql/2026-12-09-liens-compte-participant.sql` (jetons 30 jours, désinscription), puis écrire la fonction d'envoi (mailer.ts, lots de 40, plafond Gmail 450/jour : 347 = 1 jour) qui crée les jetons via `sa_liens_compte` et joint le PDF (`pdfCompte`, même code).
- Pages participant prêtes : `/moi/lien?j=` (ouvre le compte) et `/moi/desinscription?j=` (bouton, pas d'effet à l'ouverture).
Reste aussi : vérification connecté par Romain (listes joueurs/gagnants, invitation Nook) ; « Brigade verte » et « Entrée A/B » absentes en base.
Règle : le dashboard lit tout dans le navigateur avec la session SA ; filtre des vraies opérations : `operationsReelles`. Détail : `kit/A-FAIRE.md`.
