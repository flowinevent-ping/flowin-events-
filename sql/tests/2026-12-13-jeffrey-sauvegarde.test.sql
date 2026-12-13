-- Test LOCAL de sql/2026-12-13-jeffrey-sauvegarde.sql (jamais sur la vraie base).
-- Lancer avec : sql/tests/lancer-jeffrey-sauvegarde.sh
-- Les tables ne contiennent que les colonnes lues (relevé de la base réelle le 13/12/2026).
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = warning;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;

create table public.commandes_animation (
  id text primary key, created_at timestamptz not null default now(), statut text default 'payee',
  raison_sociale text, enseigne text, siret text, adresse text, cp text, ville text, contact_nom text, email text, tel text,
  pro_id text, espace_pro_id text, activite text, montant_ht numeric, montant_tva numeric, montant_ttc numeric,
  cgv_version text, signataire_nom text, signature_acceptee boolean default false, signature_horodatage timestamptz,
  paiement_maj_at timestamptz, paiement_valide_le timestamptz
);
create table public.factures_animation (
  numero text primary key, commande_id text not null references public.commandes_animation(id),
  objet text not null default 'commande', gc_payment_id text, emise_le timestamptz not null default now(), payee_le timestamptz not null,
  mode_paiement text not null, client jsonb not null, lignes jsonb not null,
  montant_ht numeric(10,2) not null, montant_tva numeric(10,2) not null, montant_ttc numeric(10,2) not null, jeton_public text not null default md5(random()::text)
);
create table public.factures (
  id uuid primary key default gen_random_uuid(), numero text unique, type text, cible_type text, cible_id text,
  super_event_id text, client jsonb, lignes jsonb, total_ht numeric, tva_taux numeric, tva_montant numeric,
  total_ttc numeric, deduit_facture_id uuid, statut text, mode_paiement text, date_emission date,
  date_prestation date, created_at timestamptz default now(), jeton_public text
);
create table public.bons_commande (
  id text primary key, created_at timestamptz default now(), super_event_id text, raison_sociale text, adresse text, cp text, ville text,
  contact text, tel text, email text, siret text, offre_label text, montant_ht numeric, montant_tva numeric, montant_ttc numeric,
  signataire text, statut text, cgv_version text, cgv_acceptee_at timestamptz, partenaire_id text
);
create table public.pros (
  id text primary key, nom text, ville text, code_postal text, adresse text, siret text, secteur text, contact text, email text, tel text,
  entree_p date, abonne boolean, statut text, forme_juridique text, code_naf text, nom_commercial text, nb_points_vente integer,
  onboarding_fini_at timestamptz, acces_active_at timestamptz, droits jsonb, auth_id uuid
);
create table public.joueurs (
  id uuid primary key default gen_random_uuid(), ts timestamptz default now(), updated_at timestamptz, prenom text, nom text, email text,
  ville text, ddn date, date_naissance date, tel text, adresse text, ecole text, classe text, password_hash text, push_token text,
  source text, optin boolean, optin_date date, tranche_age text, age_tranche text
);

\i :export
\i :fichier

-- Clé de test : empreinte posée comme en production.
insert into public.jeffrey_cle (empreinte) values (encode(sha256(convert_to('cle-de-test-cle-de-test-cle-de-test-0123', 'UTF8')), 'hex'));

insert into public.commandes_animation (id, created_at, raison_sociale, enseigne, siret, adresse, cp, ville, contact_nom, email, tel, pro_id, activite,
    montant_ht, montant_tva, montant_ttc, cgv_version, signataire_nom, signature_acceptee, signature_horodatage) values
  ('AM-20261201-AAAAAAAA', '2026-12-01T09:00:00Z', 'TEST Boulangerie du Port', 'Au Bon Pain', '123 456 789 00012', '1 quai du Port', '06000', 'Nice',
   'Mme Test', 'Boulangerie@Test.fr', '0600000000', 'pro-42', 'Boulangerie', 445, 89, 534, 'cgv-2026-11-10', 'Mme Test', true, '2026-12-01T09:05:00Z'),
  ('AM-20261202-BBBBBBBB', '2026-12-02T09:00:00Z', 'TEST Brouillon', null, '98765432100011', 'x', '06000', 'Nice', 'M. Test', 'b@test.fr', '0', null, null,
   445, 89, 534, null, null, false, null);
insert into public.bons_commande (id, created_at, raison_sociale, contact, email, siret, offre_label, montant_ht, montant_tva, montant_ttc, statut, partenaire_id, super_event_id) values
  ('bon-1', '2026-12-03T10:00:00Z', 'TEST Station A', 'M. Haut', 'station@test.fr', '98765432100011', 'Pack Or NDS 2026', 259, 51.8, 310.8, 'envoye', 'part-7', 'se-nds-2026'),
  ('bon-2', '2026-12-03T11:00:00Z', 'TEST Station B', null, null, null, 'Pack Argent', 159, 31.8, 190.8, 'brouillon', 'part-8', 'se-nds-2026');
insert into public.pros (id, nom, contact, email, tel, siret, secteur, statut, abonne, acces_active_at) values
  ('pro-42', 'TEST Boulangerie du Port', 'Mme Test', 'Boulangerie@Test.fr', '0600000000', '123 456 789 00012', 'Boulangerie', 'actif', true, '2026-12-01T09:10:00Z'),
  ('pro-43', null, null, null, null, null, null, null, null, null);
insert into public.joueurs (id, ts, prenom, nom, email, ville, ddn, date_naissance, tel, adresse, ecole, classe, password_hash, push_token, source, optin, tranche_age) values
  ('00000000-0000-0000-0000-000000000001', '2026-11-01T10:00:00Z', 'Alice', 'Adulte', 'Alice@Test.fr', 'Nice', '1990-05-05', null, '0611', '1 rue A', 'Lycée X', '2nde', 'HASH-SECRET', 'PUSH-SECRET', 'qr-magasin', true, null),
  ('00000000-0000-0000-0000-000000000002', '2026-11-02T10:00:00Z', 'Bob', 'Mineur', 'bob@test.fr', 'Nice', null, (current_date - interval '15 years')::date, null, null, null, null, 'H', 'P', 'qr-magasin', true, null),
  ('00000000-0000-0000-0000-000000000003', '2026-11-03T10:00:00Z', 'Chloé', 'Tranche', 'chloe@test.fr', 'Vence', null, null, null, null, null, null, 'H', 'P', 'qr-ville', false, '-18'),
  ('00000000-0000-0000-0000-000000000004', '2026-11-04T10:00:00Z', 'Dan', 'Inconnu', 'dan@test.fr', 'Cannes', null, null, null, null, null, null, 'H', 'P', 'qr-ville', false, null),
  ('00000000-0000-0000-0000-000000000005', '2026-11-05T10:00:00Z', null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);

-- 1. Droits et clé -------------------------------------------------------------------------------
set role anon;
do $$
declare v jsonb; v_ok boolean;
begin
  v_ok := false; begin perform public._jeffrey_sauvegarde(); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1a. fonction interne fermée à la clé publique';
  v_ok := false; begin perform public._jeffrey_comptes(); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1b. comptes internes fermés à la clé publique';
  v := public.jeffrey_sauvegarde_cle('mauvaise-cle-mauvaise-cle-mauvaise-cle-12', null, 10);
  assert v->>'erreur' = 'refuse', '1c. mauvaise clé : refus (documents)';
  v := public.jeffrey_comptes_cle('mauvaise-cle-mauvaise-cle-mauvaise-cle-12', null, 10);
  assert v->>'erreur' = 'refuse', '1d. mauvaise clé : refus (comptes)';
  v := public.jeffrey_piece_cle('mauvaise-cle-mauvaise-cle-mauvaise-cle-12', 'contrat:AM-20261201-AAAAAAAA');
  assert v->>'erreur' = 'refuse', '1e. mauvaise clé : refus (fichier)';
  v := public.jeffrey_sauvegarde_cle(null, null, 10);
  assert v->>'erreur' = 'refuse', '1f. clé absente : refus';
end $$;
reset role;

-- 2. Documents ------------------------------------------------------------------------------------
set role anon;
do $$
declare v jsonb; d jsonb;
begin
  v := public.jeffrey_sauvegarde_cle('cle-de-test-cle-de-test-cle-de-test-0123', null, 10);
  assert v->>'contrat' = '2' and v->>'source' = 'FLWE', '2a. contrat 2, source FLWE : ' || v::text;
  assert jsonb_array_length(v->'documents') = 2, '2b. 2 documents : le contrat signé et le bon NDS émis (ni brouillon, ni commande non signée) : ' || jsonb_array_length(v->'documents');
  d := v->'documents'->0;
  assert d->>'id_externe' = 'AM-20261201-AAAAAAAA' and d->>'type' = 'bon_commande', '2c. le contrat signé en premier';
  assert d->>'signe_le' = '2026-12-01T09:05:00Z' and d->>'version' = 'cgv-2026-11-10', '2d. date de signature et version des CGV';
  assert d->>'_piece' = 'contrat', '2e. repère de fichier présent (retiré par la route)';
  assert d->'client'->>'email' = 'boulangerie@test.fr', '2f. e-mail en minuscules';
  assert d->'client'->>'id_externe' = 'pro:pro-42', '2g. compte pro lié';
  assert d->'client'->'champs'->>'cgv_version' = 'cgv-2026-11-10', '2h. CGV dans la fiche';
  assert (d->>'ttc')::numeric = 534, '2i. montant TTC';
  assert v->'documents'->1->>'id_externe' = 'bon-1' and v->'documents'->1->>'_piece' is null, '2j. bon NDS sans fichier';
  assert v->>'suivant' is null, '2k. tout tient dans la page';
  -- Pagination : 1 par page
  v := public.jeffrey_sauvegarde_cle('cle-de-test-cle-de-test-cle-de-test-0123', null, 1);
  assert jsonb_array_length(v->'documents') = 1 and v->>'suivant' is not null, '2l. page de 1 + curseur : ' || v::text;
  v := public.jeffrey_sauvegarde_cle('cle-de-test-cle-de-test-cle-de-test-0123', (v->>'suivant')::timestamptz, 1);
  assert v->'documents'->0->>'id_externe' = 'bon-1' and v->>'suivant' is null, '2m. 2e page : le bon NDS';
end $$;
reset role;

-- 3. Comptes --------------------------------------------------------------------------------------
set role anon;
do $$
declare v jsonb; t text;
begin
  v := public.jeffrey_comptes_cle('cle-de-test-cle-de-test-cle-de-test-0123', null, 50);
  assert v->>'ressource' = 'comptes' and v->>'contrat' = '2', '3a. ressource comptes, contrat 2';
  -- 1 pro valide (pro-43 est vide) + joueurs adultes ou d'âge inconnu : Alice, Dan (Bob mineur, Chloé -18, le dernier est vide)
  assert jsonb_array_length(v->'comptes') = 3, '3b. 3 comptes : le pro, Alice, Dan : ' || jsonb_array_length(v->'comptes') || ' ' || (select string_agg(c->>'id_externe', ',') from jsonb_array_elements(v->'comptes') c);
  assert not exists (select 1 from jsonb_array_elements(v->'comptes') c where c->>'id_externe' in ('joueur:00000000-0000-0000-0000-000000000002', 'joueur:00000000-0000-0000-0000-000000000003')), '3c. mineurs connus exclus (date de naissance et tranche -18)';
  t := v::text;
  assert t not like '%HASH-SECRET%' and t not like '%PUSH-SECRET%', '3d. jamais de mot de passe ni de jeton';
  assert t not like '%Lycée X%' and t not like '%1 rue A%' and t not like '%0611%' and t not like '%1990%', '3e. jamais d''école, d''adresse, de téléphone ni de date de naissance d''un participant';
  assert (select c->'champs'->>'age_connu' from jsonb_array_elements(v->'comptes') c where c->>'id_externe' = 'joueur:00000000-0000-0000-0000-000000000001') = 'true', '3f. âge connu signalé';
  assert (select c->'champs'->>'age_connu' from jsonb_array_elements(v->'comptes') c where c->>'id_externe' = 'joueur:00000000-0000-0000-0000-000000000004') = 'false', '3g. âge inconnu signalé';
  assert (select c->'champs'->>'role' from jsonb_array_elements(v->'comptes') c where c->>'id_externe' = 'pro:pro-42') = 'pro', '3h. rôle pro';
  assert (select c->'champs'->>'optin' from jsonb_array_elements(v->'comptes') c where c->>'id_externe' like 'joueur:%0001') = 'true', '3i. opt-in transmis';
  v := public.jeffrey_comptes_cle('cle-de-test-cle-de-test-cle-de-test-0123', null, 2);
  assert jsonb_array_length(v->'comptes') = 2 and v->>'suivant' is not null, '3j. pagination des comptes';
  v := public.jeffrey_comptes_cle('cle-de-test-cle-de-test-cle-de-test-0123', (v->>'suivant')::timestamptz, 2);
  assert jsonb_array_length(v->'comptes') >= 1, '3k. page suivante';
end $$;
reset role;

-- 4. Fichiers -------------------------------------------------------------------------------------
set role anon;
do $$
declare v jsonb;
begin
  v := public.jeffrey_piece_cle('cle-de-test-cle-de-test-cle-de-test-0123', 'contrat:AM-20261201-AAAAAAAA');
  assert (v->>'ok')::boolean and v->>'type' = 'contrat' and v->'ligne'->>'raison_sociale' = 'TEST Boulangerie du Port', '4a. ligne du contrat signé';
  v := public.jeffrey_piece_cle('cle-de-test-cle-de-test-cle-de-test-0123', 'contrat:AM-20261202-BBBBBBBB');
  assert v->>'erreur' = 'introuvable', '4b. commande non signée : pas de fichier';
  v := public.jeffrey_piece_cle('cle-de-test-cle-de-test-cle-de-test-0123', 'bon:bon-1');
  assert v->>'erreur' = 'type_inconnu', '4c. type inconnu refusé';
  v := public.jeffrey_piece_cle('cle-de-test-cle-de-test-cle-de-test-0123', 'facture:FL-AM-2026-99999');
  assert v->>'erreur' = 'introuvable', '4d. facture inconnue';
end $$;
reset role;

-- 5. Clé non posée : 503 côté route -----------------------------------------------------------------
delete from public.jeffrey_cle;
set role anon;
do $$ begin
  assert public.jeffrey_sauvegarde_cle('cle-de-test-cle-de-test-cle-de-test-0123', null, 10)->>'erreur' = 'non_configure', '5a. empreinte absente : non configuré';
end $$;
reset role;

-- 6. Retour arrière ------------------------------------------------------------------------------------------
\i :retour
do $$ begin
  assert not exists (select 1 from pg_proc where proname in ('jeffrey_sauvegarde_cle', 'jeffrey_comptes_cle', 'jeffrey_piece_cle', '_jeffrey_sauvegarde', '_jeffrey_comptes', '_jeffrey_page')), '6a. retour arrière : fonctions retirées';
  assert exists (select 1 from pg_proc where proname = 'jeffrey_export_cle'), '6b. le branchement des factures reste intact';
end $$;
\echo OK sauvegarde Flowin Event : tous les contrôles passent
