# Mémoire : facturation-crm (créée le 21/11/2026 ; ≤120 lignes)

Le chat principal ne doit PAS reposer ces questions à Romain avant d'avoir lu cette mémoire et les sources.

## Qui est Jeffrey CRM (faits documentés)
- « Jeffrey CRM » (écrit `Jeffrey-crm`, parfois « Jeffyre » dans `roadmap.ts`) est un AUTRE projet du même propriétaire, même SIRET (un seul SIRET sous BAITA EURL / OPConsult, confirmé par Romain le 18/09 pour toutes les marques dont Flowin Event) ; il édite les factures légales.
- Projet Supabase distinct `pxqeelvavgzfyrwtgmib`, org Supabase `3opconsult` (plan gratuit au 18/09), qui héberge aussi le projet Nexto `wmiawwaxwlvascyflpba` (`docs/rapatriement-compte-maitre.md`). Déployé sur Vercel `jeffrey-crm.vercel.app` (SSO Vercel actif au 18/09).
- Schéma lu le 18/09 (`admin/lib/roadmap.ts`) : tables contacts, devis, factures, frais, documents_contact, reglements_facture, toutes taguées par la colonne `espace` ; table `sequences` (compteur par espace pour les contacts, global pour devis / factures au 18/09). Espaces en production : Baïta Fenêtres & Vérandas (BAI), Opconsult (OPC), Worknfun.
- Jeffrey a déjà sa présentation de facture (FA-2026-00001, décompte du dossier, suivi des règlements) : ne pas la recréer dans Flowin.

## Décision du 03/12/2026 (REMPLACE celle du 18/09 sur le sens et le moment)
- Romain, le 25/11, confirmé le 03/12 : Jeffrey VIENT CHERCHER chaque soir (bot, en fin de journée) les factures définitives de Flowin Event, crée le compte client, leur donne son numéro, puis RENVOIE ce numéro ici par un accusé. Ce n'est plus « numéro demandé à Jeffrey avant de générer le document » (18/09) ni « Flowin pousse » : Flowin Event ne fait qu'exposer deux routes.
- Le contrat (format exact) vit dans le dépôt jeffrey-CRM, `docs/claude/CONTRAT-SYNC.md`. Ne pas le recopier ici.
- Côté Flowin Event (PR du 03/12, branche `claude/jeffrey-crm-project-resume-2rv156`) : routes `admin/app/api/jeffrey/export` (GET) et `admin/app/api/jeffrey/accuse` (POST), outils `admin/lib/jeffrey.ts` (la route transmet la clé de l'en-tête `Authorization: Bearer` à la base, qui la compare à son empreinte, table `jeffrey_cle` : aucune variable Vercel, appel avec la clé publique) ; SQL `sql/2026-12-03-jeffrey-export.sql` (APPLIQUÉ en production le 03/12, vérifié identique au fichier) ; test local `sql/tests/lancer-jeffrey-export.sh`.
- Ce qui sort : `factures_animation` (toutes, définitives par construction) et `factures` NDS (statut `emise` ou `payee`, type `facture`). Aucun devis, aucun bon de commande, aucun avoir (il n'en existe pas).
- Le numéro Jeffrey est rangé dans la table À PART `jeffrey_accuses` : `factures_animation` reste immuable. Cette table remplace les colonnes `numero_externe` / `crm_id` / `crm_synchro_le`, la vue `export_crm_animation` et `admin_enregistrer_numero_crm` prévues par le SQL 08 (jamais appliqué) : ne pas construire les deux.
- Valeur de `espace` dans Jeffrey : `FLWE`. Numéro Jeffrey pris dans la série OP Consult (`FA-OPC-AAAA-NNNNN`), compte client `C-FLWE-NNNNN` (décisions côté Jeffrey).
- Pas de rattrapage : Jeffrey ne reprend rien d'antérieur à la date de branchement sans décision de Romain (les 5 factures NDS de 2026 ne partent donc pas d'elles-mêmes).
- NON TRANCHÉ : le PDF Flowin porte toujours la référence FL-AM / FL-2026 ; le numéro Jeffrey arrive le soir. Quel numéro fait foi sur le document remis au client, et faut-il l'afficher sur le PDF : à valider avec l'expert-comptable (piège « numéro provisoire » ci-dessous). Rien n'est affiché à l'écran pour l'instant.
- Une facture NDS reste modifiable par le SA après émission : si son montant change après le passage de Jeffrey, Jeffrey ne réécrit rien et lève une alerte dans son journal.

## Schéma décidé par Romain (18/09 ; sens et moment remplacés le 03/12, voir ci-dessus)
- Flowin Event émet la commande / la facture avec sa RÉFÉRENCE INTERNE : bon `AM-AAAAMMJJ-XXXXXXXX`, facture `FL-AM-AAAA-NNNNN` via `prochain_numero_facture_animation()` (SQL 08, seul endroit qui fabrique le numéro).
- Il la pousse à Jeffrey CRM, qui attribue le NUMÉRO LÉGAL : `facturation_config.source_numerotation = 'crm'` ; colonnes `numero_externe`, `crm_id`, `crm_synchro_le` (commandes_animation et factures_animation) ; vue d'export `export_crm_animation` ; fonction SA `admin_enregistrer_numero_crm` (journalisée) ; la référence FL-AM reste interne, continue de s'incrémenter, sans trou.
- Décisions du 18/09 (roadmap) : option B, une série continue par marque (préfixes : Flowin Event FL, Opconsult OPC, Worknfun WNF, Flowin Révision FLR, Ping PING, Baïta BT par défaut) ; câblage direct (les liens « Voir le bon / la facture » pointent vers les pages Jeffrey) ; le numéro légal est demandé à Jeffrey AVANT de générer le document (appel synchrone, incrémentation atomique), jamais poussé après coup.
- Garde-fous du doc : un seul mode à la fois ; en mode `crm`, pas d'envoi de facture tant que `numero_externe` est vide (à décider) ; factures FL-AM déjà émises gardent leur numéro (immuables), le CRM reprend à une date de bascule.
- Défaut actuel : `source_numerotation = 'flowin'` (numéro légal = FL-AM).

## Ce qui N'EST PAS construit
- Au 03/12 (soir) : mis en service côté Flowin Event par Claude, à la demande de Romain (« c'est toi qui fais les branchements ») : PR fusionnée, SQL appliqué, empreinte de la clé posée, routes vérifiées en local contre la vraie base (200 avec la bonne clé : les 5 factures NDS ; 401 sinon). Rien ne bouge tant que Romain n'allume pas la synchronisation dans Jeffrey (mode essai d'abord). Flowin Event n'écrit jamais dans Jeffrey : c'est Jeffrey qui lit.
- API / identifiants / environnement de test de Jeffrey CRM : inconnus dans le dépôt. Valeur exacte de `espace` pour Flowin Event : non confirmée.
- Statut en production de `sql/08-bon-commande-v2.sql` : l'en-tête dit « NON APPLIQUÉ » ; non vérifié (à lire dans `list_migrations` / `pg_proc` avant de conclure). `sql/2026-11-10-lot-a.sql` (déclaration de virement, `emettre_facture_animation` nouvelle grille) : application non confirmée dans ce dépôt.
- Accès externe aux pages Jeffrey pour un client : bloqué par le SSO Vercel (options : domaine personnalisé, désactiver le SSO, page à jeton). Plan Supabase gratuit de l'org 3opconsult : pause automatique, à passer en payant avant un rôle d'autorité de numérotation.
- Avoirs : inexistants côté Flowin. Chaîne NDS (`bons_commande` / `factures`) : numéros saisis à la main, trous 0003, 0004, 0006, ordre non chronologique (audit 07/11, anciennes données, politiques depuis resserrées).

## Les 13 questions ouvertes (doc FACTURATION-AM §4, à ne pas reposer sans relire)
1. Nom exact du CRM et API : NOM maintenant connu (Jeffrey CRM) ; API, authentification, limites, environnement de test : à compléter (Q1-Q2).
2. Le CRM génère-t-il devis et factures et leurs numéros légaux ? (Q3 ; la roadmap indique que oui pour le numéro légal).
3. Qui fait foi et à partir de quelle date ; sort des FL-AM déjà émises (Q4).
4. Sens de la synchronisation, Flowin vers CRM seul ou aussi retour (statut de paiement, avoirs) (Q5).
5. Quand pousser : signature du bon, paiement validé ou émission (Q6) ; le principe 18/09 dit : numéro demandé avant génération.
6. Champs et identifiants à stocker ; rapprochement client par SIRET ou e-mail (Q7).
7. Avoirs et annulations, numérotation (Q8) ; TVA, arrondi, mentions légales (Q9).
8. Reprise de l'historique, format (Q10) ; reprise sur erreur si le CRM est indisponible (Q11).
9. Prélèvements mensuels GoCardless : une facture CRM par mensualité (Q12) ; PDF Flowin ou PDF du CRM comme référence (Q13).

## Pièges connus
- Double numérotation : Flowin et le CRM émettent chacun une facture pour la même vente : le client reçoit deux factures.
- Numéro provisoire envoyé au client puis numéro légal poussé après : le document transmis n'a pas le bon numéro.
- Copie du PDF `bon-commande-pdf.js` : doit avoir le même MD5 que la copie `_shared` (script de vérification avant push).
- `PAIEMENT_ACTIF=false` : paiement par virement déclaré (RPC `declarer_virement_animation`), pas de paiement en ligne.
- Ne pas confondre avec les bons NDS (chaîne A) : deux chaînes existent (A NDS, B animation).

## Ouvert
- Numéro qui fait foi sur le PDF (expert-comptable) ; reprise ou non des factures NDS 2026 ; préfixe Baïta B ou BT ; mécanisme d'accès externe ; plan Supabase de Jeffrey.
- Vérifier en lecture seule l'état prod de SQL 08 et lot-a avant toute proposition.

## Historique 6 mois (Notion + git, importé le 24/11/2026). Sources : voir SOURCES.md (HUB, CGV)
- 24/06 · CGV NDS 2026 en base (`documents_legaux` id `cgv-nds-2026`, v1, validé ; page `cgv-nds.html`, case bloquante dans le bon de commande). Paiement avant le 09/07/2026 par virement ou chèque, sinon commande annulée de plein droit ; retard : pénalités et indemnité forfaitaire de 40 € (CGV art. 5). Aucun paiement en ligne (CGV).
- 24/06 · Mécanique du bon d'achat : OPConsult achète au commerce un bon (90 / 159 / 259 € selon l'offre), distribué au gagnant par ticket e-mail, honoré à la présentation du ticket (CGV art. 3).
- 09/07 · Factures jamais créées : la clé anon n'avait aucun droit sur `factures` (seulement authenticated). Après correction : facture auto depuis un bon, numéro figé `FL-2026-XXXX-01`, contenu éditable, PDF. À restreindre ensuite (HUB 09/07). Les bons étaient bien enregistrés, rien n'était perdu : il fallait cliquer « Enregistrer ».
- 03/08 · Factures NDS 2026 « officialisées » pour deux partenaires ; kit de clôture partenaires et 14 brouillons Gmail créés (titres HUB 03/08, détail non lu). Aucun envoi sans go de Romain.
- 16/09 · Bon de commande et facture rattachés à CHAQUE opération (onglet Contrat), plus au seul super event NDS (REF #41, lot 6).
- Git (date non relevée) · Commit `ba889930` : accès public à un bon ou une facture par JETON (« vrai bug derrière renvoie vers accès SA ») ; `96411e43` : facture en lecture seule par défaut.
- 29/06 · Contact et signature des supports : adresse de contact commune, jamais le nom de Romain sur les supports clients (AUTO28, AUD29). Ne pas recopier coordonnées personnelles dans la mémoire.

## Sauvegarde dans Jeffrey, contrat version 2 (13/12/2026)
Le contrat est écrit dans le dépôt jeffrey-CRM (`docs/claude/CONTRAT-SYNC.md`, section « Version 2 ») : ne pas le recopier ici.
- Ce qui part : bons de commande animation validés en ligne (= contrat signé, CGV acceptées, version et date), bons de commande NDS émis, fiches comptes (pros ; participants en champs minimaux, mineurs connus exclus, jamais de date de naissance, mot de passe, jeton, adresse, téléphone, école ni classe).
- Fichiers PDF : fabriqués par `/api/jeffrey/piece` avec les modèles existants (`lib/documentsAnimation.ts`, `public/bon-commande-pdf.js`), rendus reproductibles (`lib/jeffreyPdf.ts`) pour que la somme SHA-256 annoncée par l'export soit celle du fichier. Pas de PDF pour les bons NDS (pas de modèle serveur).
- SQL : `sql/2026-12-13-jeffrey-sauvegarde.sql` (+ retour arrière). NON appliqué : tant qu'il ne l'est pas, l'export répond comme avant (contrat 1) et les comptes répondent 400.
- Tests : `sql/tests/lancer-jeffrey-sauvegarde.sh` (base locale), `node admin/scripts/tester-jeffrey-sauvegarde.mjs` (routes contre fausse base).
- Décision à prendre par Romain : participants dont l'âge est inconnu (656 sur 843 le 13/12) : ils sont exportés avec `age_connu: false` ; l'interrupteur « fiches comptes » de Jeffrey reste éteint tant qu'il n'a pas dit oui.
