# Profil Pro (commerçant ou partenaire)
Entrée : « Flowin Event · Pro ». Voir aussi `COMMUN.md` (Design).

## Ce qui est propre
Il s'inscrit (parcours en 3 écrans), configure et publie une animation, suit passages et joueurs, scanne les lots, voit sa base client, envoie des annonces à ses contacts, rejoint un Super Event comme station.

## Règles
Un seul jeu par animation, plusieurs animations possibles. Pas de logo à l'inscription (dans « Mon profil »). On dit « Valider mon bon de commande », jamais « signer ». Le jeu est visible avant paiement ; paiement à la publication.

### Décisions du 13/12/2026 (Romain, audit de recette, maquettes https://claude.ai/artifact/3SRRhCombwvnh9Vx6hhNm1)
- **Version pilote : aucune validation par Flowin** (compte pro, animation, rejoindre un super event). Le verrou « en attente » ne revient que si `PAIEMENT_ACTIF` ; le paiement par carte viendra ensuite (modèle mensuel ou annuel, à la création du compte ou à la publication, à choisir), avec validation automatique une fois payé.
- **SIRET : demandé UNE seule fois, à l'inscription.** Jamais redemandé plus tard sauf pour un pro qui a choisi « Pas de SIRET ».
- **Parcours cible** : inscription, compte et mot de passe, proposition d'installer Flowin (méthode et descriptif), espace pro (import du fichier client), animation (un jeu parmi quiz bonus, roue, tombola ; lots avec conditions ; date de début ET de fin), QR digital et QR de suivi, puis super event : le pro le rejoint seul, sa station se place sur la carte d'après son adresse, il reçoit un second QR pour ce super event.
- **Un compte par organisation** : la Ville de Vence n'a qu'un compte, « Service événementiel », organisateur de Nuits du Sud 2026. Charvolin = sponsor, pas station de jeu.
- **Offres flash** (maquette « Offres flash, version complète ») : offre à durée limitée avec compte à rebours. Le pro choisit le type (invendus, dernière pièce, les premiers), tape le produit, choisit la catégorie, la quantité, le prix éventuel et la durée (30 min, 1 h 30, 3 h, sur mesure). Elle s'affiche sur la carte, dans l'appli et le parcours selon les canaux que le Super Admin active ; les clients favoris du commerce sont alertés à la mise en ligne.
- **Compte de recette** : nom commençant par « TEST », masqué au Super Admin et à la carte publique ; à supprimer après la recette.

## Argent
Voir `paiement.md` (source unique des prix). Aucun montant n'est écrit ici.

## Code
`admin/app/pro`, `admin/components/pro`, `admin/components/creation` ; `admin/lib/pro.ts`, `inscriptionPro.ts`, `commandesPro.ts`, `crmPro.ts`, `annoncesPro.ts`, `droitsPro.ts`, `statsPro.ts`, `operations.ts`.

## Si ton sujet touche une rubrique
| Sujet | Rubrique à lire aussi |
|---|---|
| Prix, bon de commande, facture | `paiement.md` |
| Jeu, lots, banques de questions | `jeux-tirages.md` |
| Fichier client, droits, consentement | `donnees-securite.md` |
| Plaquette, vidéo, texte | `contenu.md` |

## À faire et notes
Fait le 25/11 : trois jeux (quiz solo retiré de la création), objectifs affichés, curseur de durée. Grille de prix provisoire dans `REGLES.md` (pas encore dans `reglement.ts`). À faire : case parrainage de la roue (pro et joueur), lots restants et utilisés par lot, attribution des tickets à vérifier en base (accord de Romain), choix du pro côté Super Admin, import du fichier client, scanner caméra non vérifié. Fait le 09/12 : offres flash codées (`/pro/flash`, lien « Offre flash » sur l'accueil ; l'offre part « À valider », 3 en cours au plus), SQL à appliquer. Hub : voir Super Admin. Détail : `kit/A-FAIRE.md`.
