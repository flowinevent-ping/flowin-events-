# Maquettes validées par Romain le 09/12/2026 : à construire

Maquettes : https://claude.ai/artifact/3SRRhCombwvnh9Vx6hhNm1 (5 planches). Règles : less is more, un geste par écran, bouton retour partout, jamais de violet ni d'emoji, aucune donnée inventée.

## A. Fin de parcours joueur (après « Valider mon ticket ») : PRIORITÉ, test de Sarah sur la boulangerie
Moteur : `admin/lib/masters/engine.ts` (écrans `c-inscription`, `c-ticket`, `c-carte`, `c-raccourci`) et `admin/app/jouer/JouerClient.tsx`.
1. Coordonnées : prénom, nom, e-mail, téléphone, **date de naissance** (3 sélecteurs jour / mois / année, remplace la tranche d'âge ; l'âge et la tranche se calculent). Case « Je reste en contact avec <commerce> et le jeu Flowin » + mention « Tes données restent chez Flowin, ni échangées ni vendues ». Bouton « Créer mon compte et valider » : **le compte participant est créé** (connexion par lien e-mail déjà en place, `lib/connexionJoueur.ts`) et **le ticket est rangé dans son profil**.
2. Ticket validé : numéro, « enregistré une seule fois » ; le retour arrière ne revalide pas (son corrigé PR #130).
3. Les autres commerces : carte + « Me localiser » (géolocalisation) ; « Oui, voir la carte » / « Plus tard ».
4. Installer Flowin : « Plus rapide qu'une appli », onglets iPhone / Android, 3 étapes, « Oui, je l'installe » / « Plus tard » (réutiliser `lib/pwaInstall.ts`).
Bug à reproduire : après validation, arrivée sur la page Partenaires sans bouton retour visible.
Colonne à prévoir : `joueurs.date_naissance date` (SQL avec accord de Romain).

## B. Profil participant (`/moi`)
Accueil : nom, bloc « Mes tickets · N en jeu · N gagnants », raccourcis Super events autour de moi, Carte des commerces, Offres flash, Mes commerces préférés.
Mes tickets : onglets En jeu / Gagnants ; en jeu rangés par catégorie (super event, animations), tirage le plus proche en haut ; gagnants : lot à retirer avec QR, date d'expiration, puis « Déjà retirés ».
Commerces préférés : cœur sur la fiche d'un commerce ; onglets Mes préférés / Tous ; leurs offres flash en premier. Table à prévoir : `joueurs_favoris (joueur_id, pro_id)`.

## C. Découvre le super event
1. « Utiliser ma position » ou « Choisir ma ville ». 2. Super events en cours, une ligne par ville (Vence). 3. Carte des stations numérotées + liste. 4. Fiche station : Comment s'y rendre (à pied, en voiture, Google Maps, Waze) + les 3 explications + « Y aller ».
Données d'exemple pour tester : super event fictif « Marché de Noël de Vence » (Nook Café, Marché U, Monoprix, La Chocolaterie, Espace culturel Leclerc, Producteurs du marché), marqué TEST, jamais dans les vrais chiffres.

## D. Offres flash
Pro : type (Invendus, Dernière pièce, Les premiers), texte, de / à, limite facultative, aperçu, « Lancer l'offre flash ».
Joueur : pastille « Flash » sur la carte, fiche avec temps restant, distance, « J'y vais ».
Admin (`/dashboard`) : liste En cours / Terminées, par offre 3 interrupteurs Carte / Appli / Parcours, état En ligne / À valider ; fin automatique à l'heure.
Table à prévoir : `offres_flash (id, pro_id, type, texte, debut, fin, limite, diffusion_carte, diffusion_appli, diffusion_parcours, statut)`.

## E. E-mail « Ton compte Flowin est prêt » + PDF : PRÉPARÉ (envoi verrouillé, 09/12)
Rangé dans Commercial › Diffusion. Envoi par le compte Flowin (Gmail, Resend en secours, `supabase/functions/_shared/mailer.ts`) **seulement sur le go de Romain**. PDF par participant avec QR vers un lien de connexion personnel (30 jours).
