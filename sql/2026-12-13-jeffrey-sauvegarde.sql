-- Sauvegarde dans Jeffrey CRM (13/12/2026) : contrat version 2.
-- À exécuter dans Supabase > SQL Editor, APRÈS sql/2026-12-03-jeffrey-export.sql. NON APPLIQUÉ en
-- production : règle « SQL en production seulement après le go de Romain ». Tout est additif :
-- aucune table existante n'est modifiée, aucune fonction existante n'est redéfinie.
--
-- Jeffrey garde, par compte, une sauvegarde de ce que Flowin Event produit (le contrat est dans le
-- dépôt jeffrey-CRM, docs/claude/CONTRAT-SYNC.md, section « Version 2 ») :
--   1. les bons de commande (animation magasin signés en ligne = contrat signé avec les CGV ;
--      bons de commande NDS une fois émis) ;
--   2. les fiches comptes : pros (commerçants, organisateurs) et participants (joueurs).
-- Les factures restent exportées par jeffrey_export_cle (inchangé). Les fichiers PDF sont fabriqués
-- par les routes /api/jeffrey/* à partir des lignes rendues par jeffrey_piece_cle.
--
-- Données de participants : jamais de date de naissance, de mot de passe, de jeton, d'adresse, de
-- téléphone, d'école ni de classe. Les mineurs connus (moins de 18 ans) sont exclus.
-- Retour arrière : sql/2026-12-13-jeffrey-sauvegarde.rollback.sql

-- 1. DOCUMENTS DE SAUVEGARDE ----------------------------------------------------------------
-- « _piece » est un repère interne que la route remplace par la liste « pieces » (jamais exposé).
create or replace function public._jeffrey_sauvegarde()
returns table (modifie_le timestamptz, id_externe text, doc jsonb)
language sql
stable
security definer
set search_path = public
as $$
  -- a) Animation magasin : bon de commande validé en ligne = contrat signé, CGV acceptées.
  select
    m.modifie_le,
    c.id,
    jsonb_build_object(
      'type', 'bon_commande',
      'id_externe', c.id,
      'ref_externe', c.id,
      'definitif', true,
      'date_emission', to_char(c.created_at at time zone 'Europe/Paris', 'YYYY-MM-DD'),
      'signe_le', to_char(c.signature_horodatage at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'version', c.cgv_version,
      'objet', 'Bon de commande Flowin, jeu d''animation (contrat signé et CGV)',
      'ht', c.montant_ht, 'tva', c.montant_tva, 'ttc', c.montant_ttc,
      'statut', c.statut,
      'modifie_le', to_char(m.modifie_le at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      '_piece', 'contrat',
      'client', jsonb_build_object(
        'id_externe', case when p.pro is not null then 'pro:' || p.pro end,
        'type', 'B2B',
        'raison_sociale', nullif(trim(c.raison_sociale), ''),
        'nom', nullif(trim(c.contact_nom), ''),
        'prenom', null,
        'email', nullif(lower(trim(c.email)), ''),
        'telephone', nullif(trim(c.tel), ''),
        'adresse', nullif(trim(c.adresse), ''),
        'code_postal', nullif(trim(c.cp), ''),
        'ville', nullif(trim(c.ville), ''),
        'siret', nullif(regexp_replace(coalesce(c.siret, ''), '\s', '', 'g'), ''),
        'champs', jsonb_strip_nulls(jsonb_build_object(
          'role', 'pro',
          'enseigne', nullif(trim(c.enseigne), ''),
          'activite', nullif(trim(c.activite), ''),
          'signataire', nullif(trim(c.signataire_nom), ''),
          'cgv_version', c.cgv_version,
          'cgv_accepte_le', to_char(c.signature_horodatage at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))
      )
    )
  from public.commandes_animation c
  cross join lateral (select greatest(c.created_at, c.signature_horodatage, c.paiement_maj_at, c.paiement_valide_le) as modifie_le) m
  cross join lateral (select nullif(coalesce(c.pro_id, c.espace_pro_id), '') as pro) p
  where c.signature_acceptee is true and c.signature_horodatage is not null

  union all

  -- b) NDS : bons de commande émis (un brouillon n'est jamais sauvegardé).
  select
    b.created_at,
    b.id,
    jsonb_build_object(
      'type', 'bon_commande',
      'id_externe', b.id,
      'ref_externe', b.id,
      'definitif', true,
      'date_emission', to_char(b.created_at at time zone 'Europe/Paris', 'YYYY-MM-DD'),
      'signe_le', case when b.cgv_acceptee_at is not null
                       then to_char(b.cgv_acceptee_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end,
      'version', b.cgv_version,
      'objet', coalesce(nullif(trim(b.offre_label), ''), 'Bon de commande ' || b.id),
      'ht', b.montant_ht, 'tva', b.montant_tva, 'ttc', b.montant_ttc,
      'statut', b.statut,
      'modifie_le', to_char(b.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'client', jsonb_build_object(
        'id_externe', case when nullif(trim(b.partenaire_id), '') is not null then 'partenaire:' || trim(b.partenaire_id) end,
        'type', 'B2B',
        'raison_sociale', nullif(trim(b.raison_sociale), ''),
        'nom', nullif(trim(b.contact), ''),
        'prenom', null,
        'email', nullif(lower(trim(b.email)), ''),
        'telephone', nullif(trim(b.tel), ''),
        'adresse', nullif(trim(b.adresse), ''),
        'code_postal', nullif(trim(b.cp), ''),
        'ville', nullif(trim(b.ville), ''),
        'siret', nullif(regexp_replace(coalesce(b.siret, ''), '\s', '', 'g'), ''),
        'champs', jsonb_strip_nulls(jsonb_build_object(
          'role', 'pro', 'super_event', b.super_event_id, 'signataire', nullif(trim(b.signataire), '')))
      )
    )
  from public.bons_commande b
  where b.statut is not null and b.statut <> 'brouillon' and b.montant_ttc is not null
$$;

-- 2. FICHES COMPTES --------------------------------------------------------------------------
create or replace function public._jeffrey_comptes()
returns table (modifie_le timestamptz, id_externe text, compte jsonb)
language sql
stable
security definer
set search_path = public
as $$
  -- Pros : commerçants et organisateurs.
  select
    coalesce(p.acces_active_at, p.onboarding_fini_at, p.entree_p::timestamptz, '2026-01-01'::timestamptz),
    'pro:' || p.id,
    jsonb_build_object(
      'id_externe', 'pro:' || p.id,
      'type', 'B2B',
      'raison_sociale', nullif(trim(coalesce(p.nom_commercial, p.nom)), ''),
      'nom', nullif(trim(p.contact), ''),
      'prenom', null,
      'email', nullif(lower(trim(p.email)), ''),
      'telephone', nullif(trim(p.tel), ''),
      'adresse', nullif(trim(p.adresse), ''),
      'code_postal', nullif(trim(p.code_postal), ''),
      'ville', nullif(trim(p.ville), ''),
      'siret', nullif(regexp_replace(coalesce(p.siret, ''), '\s', '', 'g'), ''),
      'modifie_le', to_char(coalesce(p.acces_active_at, p.onboarding_fini_at, p.entree_p::timestamptz, '2026-01-01'::timestamptz)
                            at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'champs', jsonb_strip_nulls(jsonb_build_object(
        'role', 'pro',
        'secteur', nullif(trim(p.secteur), ''),
        'statut', nullif(trim(p.statut), ''),
        'forme_juridique', nullif(trim(p.forme_juridique), ''),
        'code_naf', nullif(trim(p.code_naf), ''),
        'abonne', p.abonne,
        'nb_points_vente', p.nb_points_vente))
    )
  from public.pros p
  where nullif(trim(coalesce(p.nom_commercial, p.nom, '')), '') is not null
     or nullif(trim(coalesce(p.email, '')), '') is not null

  union all

  -- Participants (joueurs). Champs strictement limités ; mineurs connus exclus.
  select
    coalesce(j.updated_at, j.ts),
    'joueur:' || j.id::text,
    jsonb_build_object(
      'id_externe', 'joueur:' || j.id::text,
      'type', 'B2C',
      'raison_sociale', null,
      'nom', nullif(trim(j.nom), ''),
      'prenom', nullif(trim(j.prenom), ''),
      'email', nullif(lower(trim(j.email)), ''),
      'telephone', null,
      'ville', nullif(trim(j.ville), ''),
      'modifie_le', to_char(coalesce(j.updated_at, j.ts) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'champs', jsonb_strip_nulls(jsonb_build_object(
        'role', 'participant',
        'source', nullif(trim(j.source), ''),
        'optin', coalesce(j.optin, false),
        'optin_date', j.optin_date,
        'age_connu', coalesce(j.date_naissance, j.ddn) is not null))
    )
  from public.joueurs j
  where (nullif(trim(coalesce(j.email, '')), '') is not null or nullif(trim(coalesce(j.nom, '')), '') is not null)
    -- Mineurs connus exclus : date de naissance de moins de 18 ans, ou tranche « -18 ».
    and coalesce(coalesce(j.date_naissance, j.ddn) > (current_date - interval '18 years'), false) = false
    and coalesce(nullif(trim(j.tranche_age), ''), nullif(trim(j.age_tranche), ''), '') <> '-18'
$$;

-- 3. PAGINATION (même règle que jeffrey_export : tous les éléments de même date dans la même page) ---
-- p_lignes : tableau [{m: date ISO, id: texte, v: objet}] déjà trié par (m, id).
create or replace function public._jeffrey_page(p_lignes jsonb, p_limite integer)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  v_limite integer := least(greatest(coalesce(p_limite, 200), 1), 500);
  v_n integer := jsonb_array_length(p_lignes);
  v_borne text;
  v_page jsonb;
  v_suivant text;
begin
  if v_n <= v_limite then
    return jsonb_build_object('elements', coalesce((select jsonb_agg(l->'v' order by o) from jsonb_array_elements(p_lignes) with ordinality t(l, o)), '[]'::jsonb), 'suivant', null);
  end if;
  v_borne := p_lignes->v_limite->>'m';
  select jsonb_agg(l->'v' order by o) into v_page
    from jsonb_array_elements(p_lignes) with ordinality t(l, o) where (l->>'m')::timestamptz < v_borne::timestamptz;
  v_suivant := v_borne;
  if v_page is null then
    select jsonb_agg(l->'v' order by o) into v_page
      from jsonb_array_elements(p_lignes) with ordinality t(l, o) where (l->>'m')::timestamptz = v_borne::timestamptz;
    select min(l->>'m') into v_suivant
      from jsonb_array_elements(p_lignes) l where (l->>'m')::timestamptz > v_borne::timestamptz;
  end if;
  return jsonb_build_object('elements', coalesce(v_page, '[]'::jsonb), 'suivant', v_suivant);
end;
$$;

-- 4. ENTRÉES PAR CLÉ (mêmes règles que jeffrey_export_cle : 'ok', 'refuse', 'non_configure') -------------
create or replace function public.jeffrey_sauvegarde_cle(p_cle text, p_depuis timestamptz default null, p_limite integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_etat text := public._jeffrey_cle_etat(p_cle);
  v_lignes jsonb;
  v_page jsonb;
begin
  if v_etat <> 'ok' then return jsonb_build_object('ok', false, 'erreur', v_etat); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'm', to_char(d.modifie_le at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'id', d.id_externe, 'v', d.doc)
           order by d.modifie_le, d.id_externe), '[]'::jsonb)
    into v_lignes
    from public._jeffrey_sauvegarde() d
   where p_depuis is null or d.modifie_le >= p_depuis;
  v_page := public._jeffrey_page(v_lignes, p_limite);
  return jsonb_build_object('contrat', 2, 'source', 'FLWE',
    'genere_le', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'documents', v_page->'elements', 'suivant', v_page->'suivant');
end;
$$;

create or replace function public.jeffrey_comptes_cle(p_cle text, p_depuis timestamptz default null, p_limite integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_etat text := public._jeffrey_cle_etat(p_cle);
  v_lignes jsonb;
  v_page jsonb;
begin
  if v_etat <> 'ok' then return jsonb_build_object('ok', false, 'erreur', v_etat); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'm', to_char(d.modifie_le at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'id', d.id_externe, 'v', d.compte)
           order by d.modifie_le, d.id_externe), '[]'::jsonb)
    into v_lignes
    from public._jeffrey_comptes() d
   where p_depuis is null or d.modifie_le >= p_depuis;
  v_page := public._jeffrey_page(v_lignes, p_limite);
  return jsonb_build_object('contrat', 2, 'source', 'FLWE', 'ressource', 'comptes',
    'genere_le', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'comptes', v_page->'elements', 'suivant', v_page->'suivant');
end;
$$;

-- 5. LIGNE SOURCE D'UN FICHIER ---------------------------------------------------------------------------
-- id « contrat:AM-… » : la commande signée (la route fabrique le PDF du bon de commande signé).
-- id « facture:FL-AM-… » : la facture acquittée (la route fabrique le PDF de la facture).
-- Seules les commandes validées en ligne et les factures émises sont rendues.
create or replace function public.jeffrey_piece_cle(p_cle text, p_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_etat text := public._jeffrey_cle_etat(p_cle);
  v_type text := split_part(coalesce(p_id, ''), ':', 1);
  v_ref text := substr(coalesce(p_id, ''), length(v_type) + 2);
  v_ligne jsonb;
begin
  if v_etat <> 'ok' then return jsonb_build_object('ok', false, 'erreur', v_etat); end if;
  if v_type = 'contrat' then
    select to_jsonb(c) into v_ligne from public.commandes_animation c
     where c.id = v_ref and c.signature_acceptee is true and c.signature_horodatage is not null;
  elsif v_type = 'facture' then
    select to_jsonb(f) into v_ligne from public.factures_animation f where f.numero = v_ref;
  else
    return jsonb_build_object('ok', false, 'erreur', 'type_inconnu');
  end if;
  if v_ligne is null then return jsonb_build_object('ok', false, 'erreur', 'introuvable'); end if;
  return jsonb_build_object('ok', true, 'type', v_type, 'ligne', v_ligne);
end;
$$;

-- 6. DROITS ---------------------------------------------------------------------------------------------------
revoke all on function public._jeffrey_sauvegarde() from public, anon, authenticated;
revoke all on function public._jeffrey_comptes() from public, anon, authenticated;
revoke all on function public._jeffrey_page(jsonb, integer) from public, anon, authenticated;
revoke all on function public.jeffrey_sauvegarde_cle(text, timestamptz, integer) from public, authenticated;
revoke all on function public.jeffrey_comptes_cle(text, timestamptz, integer) from public, authenticated;
revoke all on function public.jeffrey_piece_cle(text, text) from public, authenticated;
grant execute on function public.jeffrey_sauvegarde_cle(text, timestamptz, integer) to anon, service_role;
grant execute on function public.jeffrey_comptes_cle(text, timestamptz, integer) to anon, service_role;
grant execute on function public.jeffrey_piece_cle(text, text) to anon, service_role;
