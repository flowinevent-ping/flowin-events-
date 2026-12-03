-- sql/2026-12-03-jeffrey-export.sql
-- BRANCHEMENT À JEFFREY CRM : export des factures et accusé du numéro Jeffrey.
--
-- ÉTAT : APPLIQUÉ en production le 03/12/2026, à la demande de Romain (« c'est
-- toi qui fais les branchements »), et vérifié (fonctions identiques à ce fichier).
--
-- Décision de Romain (25/11, confirmée le 03/12) : chaque soir, Jeffrey vient
-- chercher les factures définitives de Flowin Event, crée le compte client,
-- leur donne son numéro, puis renvoie ce numéro ici (accusé). Le contrat
-- (format exact des échanges) vit dans le dépôt jeffrey-CRM,
-- docs/claude/CONTRAT-SYNC.md : il n'est pas recopié ici.
--
-- Ce fichier :
--   1. table jeffrey_accuses : les numéros Jeffrey reçus. Table À PART : on
--      n'écrit jamais dans factures_animation (immuable par déclencheur) ni
--      dans factures.
--   2. fonction jeffrey_export(p_depuis, p_limite) : les factures définitives,
--      au format du contrat, depuis les deux chaînes :
--        a) factures_animation (FL-AM-AAAA-NNNNN, toujours définitives) ;
--        b) factures NDS (FL-2026-XXXX-01), statut « emise » ou « payee »,
--           type « facture » (seule valeur écrite par facture-nds.html).
--   3. fonction jeffrey_accuser(p_accuses) : enregistre les numéros Jeffrey.
--
-- Droits : jeffrey_export et jeffrey_accuser ne sont appelables qu'avec la clé
-- de service. Les routes serveur admin/app/api/jeffrey/* passent par leurs
-- jumelles à clé (jeffrey_export_cle, jeffrey_accuser_cle, en bas de fichier),
-- qui exigent la clé de Jeffrey : la clé publique seule ne donne rien.
-- Lecture seule sur les factures : aucune donnée existante n'est modifiée.
-- Test local : sql/tests/2026-12-03-jeffrey-export.test.sql
--
-- RETOUR ARRIÈRE (ne supprime aucune facture) :
--   drop function if exists public.jeffrey_export(timestamptz, integer);
--   drop function if exists public.jeffrey_accuser(jsonb);
--   drop function if exists public._jeffrey_documents();
--   drop function if exists public.jeffrey_export_cle(text, timestamptz, integer);
--   drop function if exists public.jeffrey_accuser_cle(text, jsonb);
--   drop function if exists public._jeffrey_cle_etat(text);
--   delete from public.jeffrey_cle;
--   -- la table jeffrey_accuses peut rester (trace des numéros reçus)

-- 1. ACCUSÉS ------------------------------------------------------------------

create table if not exists public.jeffrey_accuses (
  type            text not null check (type in ('devis', 'facture', 'avoir')),
  id_externe      text not null,
  numero_jeffrey  text not null,
  contact_jeffrey text,
  recu_le         timestamptz not null default now(),
  primary key (type, id_externe)
);
comment on table public.jeffrey_accuses is 'Numéros attribués par Jeffrey CRM aux factures de Flowin Event (accusé du bot du soir). La référence FL-AM / FL-2026 reste le repère interne.';

alter table public.jeffrey_accuses enable row level security;   -- aucune règle : illisible hors clé de service
revoke all on public.jeffrey_accuses from public, anon, authenticated;
grant select, insert, update on public.jeffrey_accuses to service_role;

-- 2. EXPORT -------------------------------------------------------------------

-- Tous les documents exportables, au format du contrat (une ligne = un document).
create or replace function public._jeffrey_documents()
returns table (modifie_le timestamptz, id_externe text, doc jsonb)
language sql
stable
security definer
set search_path = public
as $$
  -- a) Animation magasin : une facture n'existe qu'après paiement validé.
  select
    m.modifie_le,
    f.numero,
    jsonb_build_object(
      'type', 'facture',
      'id_externe', f.numero,
      'ref_externe', f.numero,
      'definitif', true,
      'date_emission', to_char(f.emise_le at time zone 'Europe/Paris', 'YYYY-MM-DD'),
      'date_echeance', null,
      'objet', case when f.objet = 'mensualite' then 'Animation magasin, mensualité' else 'Animation magasin' end,
      'ht', f.montant_ht, 'tva', f.montant_tva, 'ttc', f.montant_ttc,
      'tva_taux', case when f.montant_ht <> 0 then round(f.montant_tva / f.montant_ht * 100, 2) end,
      'statut', case when f.payee_le is not null then 'payee' else 'envoyee' end,
      'lignes', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'designation', l.e->>'lib',
                 'detail', l.e->>'det',
                 'quantite', q.q,
                 'pu_ht', case when q.q <> 0 then round((l.e->>'ht')::numeric / q.q, 2) end,
                 'total_ht', round((l.e->>'ht')::numeric, 2)) order by l.rang)
          from jsonb_array_elements(case when jsonb_typeof(f.lignes) = 'array' then f.lignes else '[]'::jsonb end)
               with ordinality as l(e, rang)
          cross join lateral (select coalesce(nullif(l.e->>'q', '')::numeric, 1) as q) q
      ), '[]'::jsonb),
      'devis_id_externe', null,
      'facture_origine_id_externe', null,
      'modifie_le', to_char(m.modifie_le at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'numero_jeffrey', a.numero_jeffrey,
      'client', jsonb_build_object(
        'id_externe', case when p.pro is not null then 'pro:' || p.pro end,
        'type', 'B2B',
        'raison_sociale', nullif(trim(f.client->>'raison_sociale'), ''),
        'nom', nullif(trim(f.client->>'contact_nom'), ''),
        'prenom', null,
        'email', nullif(lower(trim(f.client->>'email')), ''),
        'telephone', nullif(trim(f.client->>'tel'), ''),
        'adresse', nullif(trim(f.client->>'adresse'), ''),
        'code_postal', nullif(trim(f.client->>'cp'), ''),
        'ville', nullif(trim(f.client->>'ville'), ''),
        'siret', nullif(regexp_replace(coalesce(f.client->>'siret', ''), '\s', '', 'g'), ''),
        'champs', jsonb_strip_nulls(jsonb_build_object(
          'enseigne', nullif(trim(f.client->>'enseigne'), ''),
          'activite', nullif(trim(to_jsonb(c)->>'activite'), ''),
          'commande', f.commande_id))
      )
    )
  from public.factures_animation f
  left join public.commandes_animation c on c.id = f.commande_id
  cross join lateral (select greatest(f.emise_le, f.payee_le) as modifie_le) m
  cross join lateral (select nullif(coalesce(to_jsonb(c)->>'pro_id', to_jsonb(c)->>'espace_pro_id'), '') as pro) p
  left join public.jeffrey_accuses a on a.type = 'facture' and a.id_externe = f.numero

  union all

  -- b) NDS : factures saisies depuis facture-nds.html (statut « emise »).
  select
    n.created_at,
    n.id::text,
    jsonb_build_object(
      'type', 'facture',
      'id_externe', n.id::text,
      'ref_externe', n.numero,
      'definitif', true,
      'date_emission', to_char(coalesce(n.date_emission, (n.created_at at time zone 'Europe/Paris')::date), 'YYYY-MM-DD'),
      'date_echeance', null,
      'objet', coalesce(nullif(trim(n.lignes->0->>'label'), ''), 'Facture ' || n.numero),
      'ht', round(n.total_ht, 2),
      'tva', round(coalesce(n.tva_montant, n.total_ttc - n.total_ht), 2),
      'ttc', round(n.total_ttc, 2),
      'tva_taux', n.tva_taux,
      'statut', case when n.statut = 'payee' then 'payee' else 'envoyee' end,
      'lignes', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'designation', l.e->>'label',
                 'quantite', coalesce(nullif(l.e->>'qte', '')::numeric, 1),
                 'pu_ht', round(nullif(l.e->>'pu_ht', '')::numeric, 2),
                 'total_ht', round(nullif(l.e->>'total_ht', '')::numeric, 2)) order by l.rang)
          from jsonb_array_elements(case when jsonb_typeof(n.lignes) = 'array' then n.lignes else '[]'::jsonb end)
               with ordinality as l(e, rang)
      ), '[]'::jsonb),
      'devis_id_externe', null,
      'facture_origine_id_externe', null,
      'modifie_le', to_char(n.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'numero_jeffrey', a.numero_jeffrey,
      'client', jsonb_build_object(
        'id_externe', case when nullif(trim(n.cible_id), '') is not null
                           then coalesce(nullif(trim(n.cible_type), ''), 'partenaire') || ':' || trim(n.cible_id) end,
        'type', 'B2B',
        'raison_sociale', nullif(trim(n.client->>'raison_sociale'), ''),
        'nom', null,
        'prenom', null,
        'email', nullif(lower(trim(n.client->>'email')), ''),
        'telephone', nullif(trim(coalesce(n.client->>'tel', n.client->>'telephone')), ''),
        'adresse', nullif(trim(n.client->>'adresse'), ''),
        'code_postal', nullif(trim(n.client->>'cp'), ''),
        'ville', nullif(trim(n.client->>'ville'), ''),
        'siret', nullif(regexp_replace(coalesce(n.client->>'siret', ''), '\s', '', 'g'), ''),
        'champs', jsonb_strip_nulls(jsonb_build_object(
          'super_event', n.super_event_id,
          'cible', n.cible_type,
          'bon', nullif(trim(n.client->>'bon_id'), '')))
      )
    )
  from public.factures n
  left join public.jeffrey_accuses a on a.type = 'facture' and a.id_externe = n.id::text
  where n.statut in ('emise', 'payee')
    and coalesce(n.type, 'facture') = 'facture'
    and n.total_ht is not null
    and n.total_ttc is not null
$$;

-- La page demandée par Jeffrey. p_depuis est inclus (>=). Tous les documents
-- qui ont la même date modifie_le sont dans la même page : « suivant » est
-- donc toujours une date strictement postérieure à la dernière renvoyée.
create or replace function public.jeffrey_export(p_depuis timestamptz default null, p_limite integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limite  integer := least(greatest(coalesce(p_limite, 200), 1), 500);
  v_borne   timestamptz;   -- date du premier document qui ne tient pas dans la page
  v_suivant timestamptz;
  v_docs    jsonb;
begin
  select d.modifie_le into v_borne
    from public._jeffrey_documents() d
   where p_depuis is null or d.modifie_le >= p_depuis
   order by d.modifie_le, d.id_externe
   offset v_limite limit 1;

  if v_borne is null then
    -- Tout tient dans la page.
    select coalesce(jsonb_agg(d.doc order by d.modifie_le, d.id_externe), '[]'::jsonb) into v_docs
      from public._jeffrey_documents() d
     where p_depuis is null or d.modifie_le >= p_depuis;
    v_suivant := null;
  else
    select jsonb_agg(d.doc order by d.modifie_le, d.id_externe) into v_docs
      from public._jeffrey_documents() d
     where (p_depuis is null or d.modifie_le >= p_depuis) and d.modifie_le < v_borne;
    v_suivant := v_borne;
    if v_docs is null then
      -- Plus de documents à la même date que la limite : on les renvoie tous
      -- d'un coup (la page dépasse la limite), puis on passe à la date d'après.
      select jsonb_agg(d.doc order by d.id_externe) into v_docs
        from public._jeffrey_documents() d
       where d.modifie_le = v_borne;
      select min(d.modifie_le) into v_suivant
        from public._jeffrey_documents() d
       where d.modifie_le > v_borne;
    end if;
  end if;

  return jsonb_build_object(
    'contrat', 1,
    'source', 'FLWE',
    'genere_le', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'documents', coalesce(v_docs, '[]'::jsonb),
    'suivant', case when v_suivant is not null
                    then to_char(v_suivant at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') end
  );
end;
$$;

-- 3. ACCUSÉ -------------------------------------------------------------------

-- Enregistre les numéros renvoyés par Jeffrey. Rejouer le même accusé ne
-- change rien. Un accusé pour une facture inconnue ici est ignoré.
create or replace function public.jeffrey_accuser(p_accuses jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_un     jsonb;
  v_type   text;
  v_id     text;
  v_numero text;
  v_n      integer := 0;
begin
  if p_accuses is null or jsonb_typeof(p_accuses) <> 'array' then
    raise exception 'accuses : un tableau est attendu' using errcode = '22023';
  end if;
  if jsonb_array_length(p_accuses) > 500 then
    raise exception 'accuses : 500 au plus par appel' using errcode = '22023';
  end if;

  for v_un in select * from jsonb_array_elements(p_accuses) loop
    v_type   := v_un->>'type';
    v_id     := nullif(trim(coalesce(v_un->>'id_externe', '')), '');
    v_numero := nullif(trim(coalesce(v_un->>'numero_jeffrey', '')), '');
    continue when v_type is null or v_type not in ('devis', 'facture', 'avoir') or v_id is null or v_numero is null;
    continue when not exists (select 1 from public.factures_animation f where f.numero = v_id)
              and not exists (select 1 from public.factures n where n.id::text = v_id);

    insert into public.jeffrey_accuses as a (type, id_externe, numero_jeffrey, contact_jeffrey)
    values (v_type, v_id, v_numero, nullif(trim(coalesce(v_un->>'contact_jeffrey', '')), ''))
    on conflict (type, id_externe) do update
      set numero_jeffrey  = excluded.numero_jeffrey,
          contact_jeffrey = coalesce(excluded.contact_jeffrey, a.contact_jeffrey),
          recu_le         = now()
      where a.numero_jeffrey is distinct from excluded.numero_jeffrey
         or (excluded.contact_jeffrey is not null and a.contact_jeffrey is distinct from excluded.contact_jeffrey);
    v_n := v_n + 1;
  end loop;

  return jsonb_build_object('enregistres', v_n);
end;
$$;

revoke all on function public._jeffrey_documents() from public, anon, authenticated;
revoke all on function public.jeffrey_export(timestamptz, integer) from public, anon, authenticated;
revoke all on function public.jeffrey_accuser(jsonb) from public, anon, authenticated;
grant execute on function public.jeffrey_export(timestamptz, integer) to service_role;
grant execute on function public.jeffrey_accuser(jsonb) to service_role;

-- ── Entrée par clé (03/12, mise en route) ─────────────────────────────────
-- Les routes /api/jeffrey/* n'ont besoin d'aucune variable Vercel : elles
-- transmettent la clé reçue de Jeffrey, et la base la compare à son empreinte
-- (table jeffrey_cle, une seule ligne). Flowin Event ne connaît jamais la clé
-- elle-même. Tant que l'empreinte n'est pas posée, tout appel est refusé.
create table if not exists public.jeffrey_cle (
  id boolean primary key default true check (id),
  empreinte text not null,
  posee_le timestamptz not null default now()
);
alter table public.jeffrey_cle enable row level security;   -- aucune règle : illisible par l'app
revoke all on public.jeffrey_cle from public, anon, authenticated;

-- Réponses : 'ok', 'refuse' (mauvaise clé) ou 'non_configure' (empreinte pas encore posée).
create or replace function public._jeffrey_cle_etat(p_cle text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not exists (select 1 from public.jeffrey_cle) then 'non_configure'
    when coalesce(length(p_cle), 0) >= 32
     and exists (select 1 from public.jeffrey_cle c
                  where c.empreinte = encode(sha256(convert_to(p_cle, 'UTF8')), 'hex')) then 'ok'
    else 'refuse' end;
$$;

create or replace function public.jeffrey_export_cle(p_cle text, p_depuis timestamptz default null, p_limite integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public._jeffrey_cle_etat(p_cle) <> 'ok' then
    return jsonb_build_object('ok', false, 'erreur', public._jeffrey_cle_etat(p_cle));
  end if;
  return public.jeffrey_export(p_depuis, p_limite);
end;
$$;

create or replace function public.jeffrey_accuser_cle(p_cle text, p_accuses jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if public._jeffrey_cle_etat(p_cle) <> 'ok' then
    return jsonb_build_object('ok', false, 'erreur', public._jeffrey_cle_etat(p_cle));
  end if;
  return public.jeffrey_accuser(p_accuses);
end;
$$;

revoke all on function public._jeffrey_cle_etat(text) from public, anon, authenticated;
revoke all on function public.jeffrey_export_cle(text, timestamptz, integer) from public, authenticated;
revoke all on function public.jeffrey_accuser_cle(text, jsonb) from public, authenticated;
grant execute on function public.jeffrey_export_cle(text, timestamptz, integer) to anon, service_role;
grant execute on function public.jeffrey_accuser_cle(text, jsonb) to anon, service_role;

-- Contrôles après application (lecture seule) :
--   select public.jeffrey_export(null, 5);                 -- les 5 plus anciennes factures
--   select count(*) from public.jeffrey_accuses;           -- 0 tant que Jeffrey n'a rien renvoyé
