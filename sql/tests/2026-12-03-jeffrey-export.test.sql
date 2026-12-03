-- sql/tests/2026-12-03-jeffrey-export.test.sql
-- Test LOCAL de sql/2026-12-03-jeffrey-export.sql (jamais sur la vraie base).
-- Lancer avec : sql/tests/lancer-jeffrey-export.sh
-- La base jetable ne contient que le strict nécessaire : factures_animation et
-- commandes_animation (colonnes de sql/03-commandes-animation.sql utiles ici),
-- et la table factures NDS (colonnes lues dans la base réelle le 03/12/2026 ;
-- sa définition n'est pas dans le dépôt).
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
  id text primary key, raison_sociale text, enseigne text, siret text, adresse text, cp text, ville text,
  contact_nom text, email text, tel text, pro_id text, espace_pro_id text, activite text
);
create table public.factures_animation (
  numero text primary key check (numero ~ '^FL-AM-[0-9]{4}-[0-9]{5}$'),
  commande_id text not null references public.commandes_animation(id),
  objet text not null default 'commande' check (objet in ('commande','mensualite')),
  gc_payment_id text, emise_le timestamptz not null default now(), payee_le timestamptz not null,
  mode_paiement text not null, client jsonb not null, lignes jsonb not null,
  montant_ht numeric(10,2) not null, montant_tva numeric(10,2) not null, montant_ttc numeric(10,2) not null,
  jeton_public text not null default md5(random()::text)
);
create or replace function public.factures_animation_immuable() returns trigger language plpgsql as $f$
begin raise exception 'Facture % emise : non modifiable, non supprimable (emettre un avoir).', OLD.numero using errcode = 'P0001'; end; $f$;
create trigger trg_factures_animation_immuable before update or delete on public.factures_animation
for each row execute function public.factures_animation_immuable();
create table public.factures (
  id uuid primary key default gen_random_uuid(), numero text unique, type text, cible_type text, cible_id text,
  super_event_id text, client jsonb, lignes jsonb, total_ht numeric, tva_taux numeric, tva_montant numeric,
  total_ttc numeric, deduit_facture_id uuid, statut text, mode_paiement text, date_emission date,
  date_prestation date, created_at timestamptz default now(), jeton_public text
);

\i :fichier

-- Données TEST --------------------------------------------------------------
insert into public.commandes_animation (id, raison_sociale, pro_id, activite) values
  ('AM-20261201-AAAAAAAA', 'TEST Boulangerie du Port', 'pro-42', 'Boulangerie'),
  ('AM-20261202-BBBBBBBB', 'TEST Fleurs & Co', null, null);
insert into public.factures_animation (numero, commande_id, objet, emise_le, payee_le, mode_paiement, client, lignes, montant_ht, montant_tva, montant_ttc) values
  ('FL-AM-2026-00001', 'AM-20261201-AAAAAAAA', 'commande', '2026-12-01T10:00:00Z', '2026-12-01T09:59:00Z', 'virement',
   '{"raison_sociale":"TEST Boulangerie du Port","enseigne":"Au Bon Pain","siret":"123 456 789 00012","adresse":"1 quai du Port","cp":"06000","ville":"Nice","contact_nom":"Mme Test","email":"Contact@Test.fr","tel":"0600000000"}',
   '[{"lib":"Formule annuelle Flowin, jeu d''animation","det":"Engagement 12 mois","q":1,"ht":990},{"lib":"Kit physique imprime","det":"Par boutique","q":2,"ht":298}]',
   1288, 257.60, 1545.60),
  ('FL-AM-2026-00002', 'AM-20261202-BBBBBBBB', 'mensualite', '2026-12-02T10:00:00Z', '2026-12-02T10:00:00Z', 'prelevement_sepa',
   '{"raison_sociale":"TEST Fleurs & Co","siret":null,"email":"fleurs@test.fr"}',
   '[{"lib":"Formule mensuelle Flowin, jeu d''animation","det":"Mensualite","q":1,"ht":110}]', 110, 22, 132);
insert into public.factures (id, numero, type, cible_type, cible_id, super_event_id, client, lignes, total_ht, tva_taux, tva_montant, total_ttc, statut, date_emission, created_at) values
  ('11111111-1111-1111-1111-111111111111', 'FL-2026-0001-01', 'facture', 'partenaire', 'part-7', 'se-nds-2026',
   '{"raison_sociale":"TEST Station A","adresse":"2 rue Haute","cp":"06140","ville":"Vence","siret":"98765432100011","email":"station@test.fr","bon_id":"bon-abc"}',
   '[{"label":"Pack Or NDS 2026","qte":1,"pu_ht":259,"total_ht":259}]', 259, 20, 51.80, 310.80, 'emise', '2026-07-09', '2026-12-03T08:00:00Z'),
  ('22222222-2222-2222-2222-222222222222', 'FL-2026-0002-01', 'facture', 'partenaire', 'part-8', 'se-nds-2026',
   '{"raison_sociale":"TEST Station B"}', '[]', 90, 20, 18, 108, 'brouillon', '2026-07-10', '2026-12-03T09:00:00Z'),
  ('33333333-3333-3333-3333-333333333333', 'FL-2026-0003-01', 'facture', 'partenaire', null, 'se-nds-2026',
   '{"raison_sociale":"TEST Station C"}', '[{"label":"Pack Argent","qte":1,"pu_ht":159,"total_ht":159}]', 159, 20, 31.80, 190.80, 'payee', null, '2026-12-03T09:30:00Z');

-- 1. Droits ------------------------------------------------------------------
set role anon;
do $$
declare v_ok boolean;
begin
  v_ok := false; begin perform public.jeffrey_export(null, 10); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1a. export refusé avec la clé publique';
  v_ok := false; begin perform public.jeffrey_accuser('[]'::jsonb); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1b. accusé refusé avec la clé publique';
  v_ok := false; begin perform 1 from public.jeffrey_accuses; exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1c. table des accusés illisible avec la clé publique';
end $$;
reset role;
set role authenticated;
do $$
declare v_ok boolean := false;
begin
  begin perform public.jeffrey_export(null, 10); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '1d. export refusé pour un compte connecté';
end $$;
reset role;

-- 2. Format du contrat -------------------------------------------------------
set role service_role;
do $$
declare v jsonb; d jsonb;
begin
  v := public.jeffrey_export(null, 200);
  assert v->>'contrat' = '1' and v->>'source' = 'FLWE' and v->>'genere_le' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$', '2a. en-tête du contrat';
  assert jsonb_array_length(v->'documents') = 4, '2b. 4 documents définitifs (le brouillon NDS est exclu) — reçu : ' || jsonb_array_length(v->'documents');
  assert v->'suivant' = 'null'::jsonb, '2c. suivant = null quand tout est renvoyé';
  assert (select array_agg(e->>'ref_externe' order by n) from jsonb_array_elements(v->'documents') with ordinality as t(e, n))
       = array['FL-AM-2026-00001', 'FL-AM-2026-00002', 'FL-2026-0001-01', 'FL-2026-0003-01'], '2d. du plus ancien au plus récent';

  d := v->'documents'->0;
  assert d ?& array['type','id_externe','ref_externe','definitif','date_emission','date_echeance','objet','ht','tva','ttc','tva_taux','statut','lignes','devis_id_externe','facture_origine_id_externe','modifie_le','numero_jeffrey','client'], '2e. tous les champs du contrat';
  assert d->>'type' = 'facture' and d->>'id_externe' = 'FL-AM-2026-00001' and (d->>'definitif')::boolean, '2f. identité';
  assert d->>'date_emission' = '2026-12-01' and d->>'modifie_le' = '2026-12-01T10:00:00.000000Z', '2g. dates — reçu : ' || (d->>'modifie_le');
  assert (d->>'ht')::numeric = 1288 and (d->>'tva')::numeric = 257.60 and (d->>'ttc')::numeric = 1545.60 and (d->>'tva_taux')::numeric = 20, '2h. montants';
  assert d->>'statut' = 'payee' and d->>'objet' = 'Animation magasin', '2i. statut payée';
  assert d->'lignes'->1 = '{"designation":"Kit physique imprime","detail":"Par boutique","quantite":2,"pu_ht":149.00,"total_ht":298.00}'::jsonb, '2j. lignes converties — reçu : ' || (d->'lignes'->1)::text;
  assert d->'client' ?& array['id_externe','type','raison_sociale','nom','prenom','email','telephone','adresse','code_postal','ville','siret','champs'], '2k. champs client';
  assert d->'client'->>'id_externe' = 'pro:pro-42' and d->'client'->>'type' = 'B2B'
     and d->'client'->>'raison_sociale' = 'TEST Boulangerie du Port' and d->'client'->>'nom' = 'Mme Test'
     and d->'client'->>'email' = 'contact@test.fr' and d->'client'->>'telephone' = '0600000000'
     and d->'client'->>'code_postal' = '06000' and d->'client'->>'siret' = '12345678900012', '2l. client — reçu : ' || (d->'client')::text;
  assert d->'client'->'champs' = '{"enseigne":"Au Bon Pain","activite":"Boulangerie","commande":"AM-20261201-AAAAAAAA"}'::jsonb, '2m. champs propres';
  assert d->'numero_jeffrey' = 'null'::jsonb, '2n. pas encore de numéro Jeffrey';

  d := v->'documents'->1;
  assert d->>'objet' = 'Animation magasin, mensualité' and d->'client'->'id_externe' = 'null'::jsonb and d->'client'->'siret' = 'null'::jsonb, '2o. mensualité, client sans compte';

  d := v->'documents'->2;   -- NDS « emise »
  assert d->>'id_externe' = '11111111-1111-1111-1111-111111111111' and d->>'ref_externe' = 'FL-2026-0001-01', '2p. NDS : identité';
  assert d->>'statut' = 'envoyee' and d->>'date_emission' = '2026-07-09' and (d->>'ttc')::numeric = 310.80, '2q. NDS émise = envoyée';
  assert d->'lignes'->0 = '{"designation":"Pack Or NDS 2026","quantite":1,"pu_ht":259.00,"total_ht":259.00}'::jsonb, '2r. NDS : lignes';
  assert d->'client'->>'id_externe' = 'partenaire:part-7' and d->'client'->'champs' = '{"super_event":"se-nds-2026","cible":"partenaire","bon":"bon-abc"}'::jsonb, '2s. NDS : client';

  d := v->'documents'->3;   -- NDS « payee », sans date d'émission
  assert d->>'statut' = 'payee' and d->>'date_emission' = '2026-12-03' and d->'client'->'id_externe' = 'null'::jsonb, '2t. NDS payée, date par défaut';
end $$;

-- 3. Curseur et pagination ---------------------------------------------------
do $$
declare v jsonb; w jsonb;
begin
  v := public.jeffrey_export('2026-12-02T10:00:00Z', 200);
  assert jsonb_array_length(v->'documents') = 3, '3a. depuis est inclus (>=)';
  v := public.jeffrey_export('2026-12-02T10:00:00.000001Z', 200);
  assert jsonb_array_length(v->'documents') = 2, '3b. précision à la microseconde';

  v := public.jeffrey_export(null, 1);
  assert jsonb_array_length(v->'documents') = 1 and v->>'suivant' = '2026-12-02T10:00:00.000000Z', '3c. page 1 — reçu : ' || coalesce(v->>'suivant', 'null');
  w := public.jeffrey_export((v->>'suivant')::timestamptz, 1);
  assert w->'documents'->0->>'ref_externe' = 'FL-AM-2026-00002' and w->>'suivant' = '2026-12-03T08:00:00.000000Z', '3d. page 2';
  w := public.jeffrey_export((w->>'suivant')::timestamptz, 2);
  assert jsonb_array_length(w->'documents') = 2 and w->'suivant' = 'null'::jsonb, '3e. dernière page';

  assert jsonb_array_length(public.jeffrey_export(null, 0)->'documents') = 1, '3f. limite bornée à 1 au moins';
  assert jsonb_array_length(public.jeffrey_export('2030-01-01', 200)->'documents') = 0, '3g. rien après la dernière date';
end $$;
reset role;

-- Trois factures à la même date : toujours dans la même page, sans boucle.
insert into public.commandes_animation (id, raison_sociale) values ('AM-20261204-CCCCCCCC', 'TEST Même Instant');
insert into public.factures_animation (numero, commande_id, objet, gc_payment_id, emise_le, payee_le, mode_paiement, client, lignes, montant_ht, montant_tva, montant_ttc)
select 'FL-AM-2026-0001' || g, 'AM-20261204-CCCCCCCC', 'mensualite', 'PM' || g, '2026-12-04T10:00:00Z', '2026-12-04T10:00:00Z', 'prelevement_sepa',
       '{"raison_sociale":"TEST Même Instant"}', '[]', 110, 22, 132 from generate_series(0, 2) g;
set role service_role;
do $$
declare v jsonb;
begin
  v := public.jeffrey_export('2026-12-03T09:30:00Z', 2);
  assert jsonb_array_length(v->'documents') = 1 and v->>'suivant' = '2026-12-04T10:00:00.000000Z', '3h. la page s''arrête avant le groupe de même date';
  v := public.jeffrey_export('2026-12-04T10:00:00Z', 2);
  assert jsonb_array_length(v->'documents') = 3 and v->'suivant' = 'null'::jsonb, '3i. le groupe de même date sort en entier — reçu : ' || jsonb_array_length(v->'documents');
end $$;

-- 4. Accusé ------------------------------------------------------------------
do $$
declare v jsonb; v_recu timestamptz; v_ok boolean := false;
begin
  v := public.jeffrey_accuser('[
    {"type":"facture","id_externe":"FL-AM-2026-00001","numero_jeffrey":"FA-OPC-2026-00005","contact_jeffrey":"C-FLWE-00001"},
    {"type":"facture","id_externe":"11111111-1111-1111-1111-111111111111","numero_jeffrey":"FA-OPC-2026-00006","contact_jeffrey":"C-FLWE-00002"},
    {"type":"facture","id_externe":"INCONNUE","numero_jeffrey":"FA-OPC-2026-00007"},
    {"type":"facture","id_externe":"FL-AM-2026-00002"},
    {"type":"bon","id_externe":"FL-AM-2026-00002","numero_jeffrey":"X"}]'::jsonb);
  assert v = '{"enregistres":2}'::jsonb, '4a. 2 accusés valides enregistrés — reçu : ' || v::text;
  assert (select count(*) from public.jeffrey_accuses) = 2, '4b. deux lignes';
  select recu_le into v_recu from public.jeffrey_accuses where id_externe = 'FL-AM-2026-00001';

  perform pg_sleep(0.05);
  v := public.jeffrey_accuser('[{"type":"facture","id_externe":"FL-AM-2026-00001","numero_jeffrey":"FA-OPC-2026-00005","contact_jeffrey":"C-FLWE-00001"}]'::jsonb);
  assert v = '{"enregistres":1}'::jsonb, '4c. rejeu accepté';
  assert (select count(*) from public.jeffrey_accuses) = 2, '4d. rejeu : aucun doublon';
  assert (select recu_le from public.jeffrey_accuses where id_externe = 'FL-AM-2026-00001') = v_recu, '4e. rejeu : rien ne change';

  v := public.jeffrey_export(null, 200);
  assert v->'documents'->0->>'numero_jeffrey' = 'FA-OPC-2026-00005', '4f. le numéro Jeffrey ressort dans l''export';
  assert v->'documents'->1->'numero_jeffrey' = 'null'::jsonb, '4g. les autres restent sans numéro';

  begin perform public.jeffrey_accuser('{"type":"facture"}'::jsonb); exception when sqlstate '22023' then v_ok := true; end;
  assert v_ok, '4i. un accusé qui n''est pas un tableau est refusé';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.factures_animation) = 5 and (select count(*) from public.factures) = 3, '4h. aucune facture touchée';
end $$;

-- 5. Entrée par clé : ce qu'appellent réellement les routes (clé publique + clé de Jeffrey) ----
set role anon;
do $$
declare v jsonb;
begin
  v := public.jeffrey_export_cle('cle-jeffrey-de-test-0123456789abcdef0123', null, 200);
  assert (v->>'ok')::boolean = false and v->>'erreur' = 'non_configure' and not (v ? 'documents'), '5a. empreinte absente : non configuré, aucun document';
  v := public.jeffrey_accuser_cle('cle-jeffrey-de-test-0123456789abcdef0123', '[]'::jsonb);
  assert v->>'erreur' = 'non_configure', '5b. accusé : non configuré';
end $$;
reset role;
-- Pose de l'empreinte (ce que fait la mise en route) : jamais la clé elle-même.
insert into public.jeffrey_cle (empreinte) values (encode(sha256(convert_to('cle-jeffrey-de-test-0123456789abcdef0123', 'UTF8')), 'hex'));
set role anon;
do $$
declare v jsonb; v_ok boolean := false;
begin
  v := public.jeffrey_export_cle('mauvaise-cle-mauvaise-cle-mauvaise-cle-xx', null, 200);
  assert (v->>'ok')::boolean = false and v->>'erreur' = 'refuse' and not (v ? 'documents'), '5c. mauvaise clé refusée, aucun document';
  v := public.jeffrey_export_cle(null, null, 200);
  assert v->>'erreur' = 'refuse', '5d. clé absente refusée';
  v := public.jeffrey_export_cle('cle-jeffrey-de-test-0123456789abcdef0123', null, 200);
  assert (v->>'contrat')::int = 1 and v->>'source' = 'FLWE' and jsonb_array_length(v->'documents') = 7, '5e. bonne clé : l''export complet — reçu : ' || left(v::text, 200);
  v := public.jeffrey_accuser_cle('cle-jeffrey-de-test-0123456789abcdef0123',
         jsonb_build_array(jsonb_build_object('type', 'facture', 'id_externe', v->'documents'->1->>'id_externe', 'numero_jeffrey', 'FA-OPC-2026-00006')));
  assert (v->>'enregistres')::int = 1, '5f. bonne clé : accusé enregistré';
  begin perform 1 from public.jeffrey_cle; exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '5g. l''empreinte est illisible avec la clé publique';
  v_ok := false;
  begin perform public.jeffrey_export(null, 5); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '5h. la fonction sans clé reste fermée à la clé publique';
  v_ok := false;
  begin perform public._jeffrey_cle_etat('x'); exception when insufficient_privilege then v_ok := true; end;
  assert v_ok, '5i. la vérification interne est fermée';
end $$;
reset role;

\echo OK - export et accusé Jeffrey (Flowin Event) : tous les tests passent
