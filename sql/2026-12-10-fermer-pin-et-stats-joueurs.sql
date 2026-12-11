-- =============================================================================
-- SÉCURITÉ : PIN caisse (partenaires.code_pin) et statistiques joueurs (pro_joueurs_stats)
-- fermés à l'anonyme (10/12/2026). NON APPLIQUÉ : à appliquer devant Romain, APRÈS la fusion
-- et le déploiement du code de la branche claude/sa-lot4-securite.
--
-- A. Le trou : partenaires.code_pin est lisible avec la clé publique (18 commerces, PIN à 4 chiffres),
--    et la fonction super_event_composition le renvoie aussi à tout le monde.
--    CHOIX : le PIN part dans une table à part (partenaires_pin), sans aucun droit pour anon ni
--    authenticated ; on ne le lit plus que par des fonctions qui vérifient l'appelant.
--    Pourquoi pas un REVOKE de colonne : 1) il casse tous les `select *` sur partenaires (dashboard.html,
--    bon-commande-nds.html, lib/dashboard.ts, vues security_invoker), y compris pour le Super Admin ;
--    2) il oblige à tenir une liste de colonnes autorisées à chaque nouvelle colonne (panne silencieuse) ;
--    3) « authenticated » n'est pas de confiance (un joueur connecté par lien l'est) : il faut de toute
--    façon une fonction qui teste « pro propriétaire ou super admin ».
--    La colonne partenaires.code_pin est CONSERVÉE mais vidée et verrouillée (contrainte) : un ancien
--    écran qui la lit encore affiche « — » au lieu de planter. Suppression de la colonne : plus tard.
--
-- B. Le trou : pro_joueurs_stats(p_pro_id) est exécutable par anon : genre, âge, ville, code postal des
--    joueurs d'un pro pour qui connaît son identifiant. Correction comme crm_pro (23/11) : corps dans
--    une fonction interne, la fonction publique exige le pro propriétaire ou le super admin (42501).
--
-- Fonctions de validation en caisse (verifier_pin_pro, valider_lot, accepter_ticket_expire) : mêmes
-- signatures, mêmes réponses ; elles lisent le PIN dans la nouvelle table. Aucun écran à changer.
--
-- Une seule transaction, rejouable. ROLLBACK en pied de fichier.
-- Après application : select public.schema_reference_rafraichir();  (changement de droits voulu)
-- =============================================================================

begin;

-- ═════════════════════════════ PARTIE A : PIN caisse ═════════════════════════

-- A1. Table du PIN : aucune politique, aucun droit pour anon / authenticated.
create table if not exists public.partenaires_pin (
  partenaire_id text primary key references public.partenaires(id) on update cascade on delete cascade,
  code_pin      text not null check (btrim(code_pin) <> ''),
  maj_le        timestamptz not null default now()
);
alter table public.partenaires_pin enable row level security;
revoke all on table public.partenaires_pin from public, anon, authenticated;

-- A2. Copie des PIN existants (un rejeu ne remplace jamais un PIN déjà copié ou modifié depuis).
insert into public.partenaires_pin (partenaire_id, code_pin)
select p.id, btrim(p.code_pin) from public.partenaires p where coalesce(btrim(p.code_pin), '') <> ''
on conflict (partenaire_id) do nothing;

-- Garde-fou : chaque PIN encore présent dans partenaires doit avoir sa ligne. Sinon tout est annulé.
do $$
declare v_manque int;
begin
  select count(*) into v_manque from public.partenaires p
   where coalesce(btrim(p.code_pin), '') <> ''
     and not exists (select 1 from public.partenaires_pin x where x.partenaire_id = p.id);
  if v_manque > 0 then raise exception 'copie du PIN incomplete : % commerce(s)', v_manque; end if;
end $$;

-- A3. Validation en caisse : mêmes fonctions, PIN lu dans partenaires_pin.
create or replace function public.verifier_pin_pro(p_token text, p_pin text)
 returns boolean
 language sql
 security definer
 set search_path to 'public'
as $function$
  select case
    when partenaire_du_tirage(t.id) is null then true
    else exists (select 1 from partenaires_pin pa
                  where pa.partenaire_id = partenaire_du_tirage(t.id) and pa.code_pin = btrim(p_pin))
  end
  from tirages t
  where t.retrait_token = p_token;
$function$;

create or replace function public.valider_lot(p_token text, p_pin text default null::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare v_id bigint; v_pt text; v_lim date; v_du date; v_ev text;
begin
  select id, valable_jusqu_au, event_id into v_id, v_lim, v_ev from tirages where retrait_token = p_token;
  if not found then return jsonb_build_object('ok', false, 'raison', 'introuvable'); end if;
  if not public.est_super_admin() and not (v_ev is not null and public.qr_est_proprietaire(v_ev)) then
    if p_pin is null or length(btrim(p_pin)) = 0 then
      return jsonb_build_object('ok', false, 'raison', 'pin_requis', 'message', 'Code professionnel requis.');
    end if;
    v_pt := partenaire_du_tirage(v_id);
    if v_pt is null then
      return jsonb_build_object('ok', false, 'raison', 'pin_requis', 'message', 'Aucun commerce rattache a ce billet : validation par l''equipe Flowin.');
    end if;
    if not exists (select 1 from partenaires_pin pa where pa.partenaire_id = v_pt and pa.code_pin = btrim(p_pin)) then
      return jsonb_build_object('ok', false, 'raison', 'pin_invalide', 'message', 'Code professionnel incorrect.');
    end if;
  end if;
  v_du := public.date_debut_tirage(v_id);
  if v_du is not null and v_du > current_date then
    return jsonb_build_object('ok', false, 'raison', 'pas_encore', 'valable_du', v_du,
      'message', 'Valable à partir du ' || to_char(v_du, 'DD/MM/YYYY') || '.');
  end if;
  if v_lim is not null and v_lim < current_date then
    return jsonb_build_object('ok', false, 'raison', 'expire', 'valable_jusqu_au', v_lim,
      'message', 'Billet expiré le ' || to_char(v_lim, 'DD/MM/YYYY') || '. Le commerce peut l''accepter quand même.');
  end if;
  return public._valider_lot_sans_pin(p_token, null);
end $function$;

create or replace function public.accepter_ticket_expire(p_token text, p_pin text default null::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare v_id bigint; v_pt text;
begin
  select id into v_id from tirages where retrait_token = p_token;
  if not found then return jsonb_build_object('ok', false, 'raison', 'introuvable'); end if;
  if not public.est_super_admin() then
    v_pt := partenaire_du_tirage(v_id);
    if v_pt is null or p_pin is null or not exists (select 1 from partenaires_pin pa where pa.partenaire_id = v_pt and pa.code_pin = btrim(p_pin)) then
      return jsonb_build_object('ok', false, 'raison', 'pin_invalide', 'message', 'Code professionnel incorrect.');
    end if;
  end if;
  update tirages set valable_jusqu_au = current_date where id = v_id and valable_jusqu_au < current_date;
  return public.valider_lot(p_token, p_pin);
end $function$;

-- A4. Création de la fiche commerce d'un pro : le PIN tiré au hasard va dans partenaires_pin.
create or replace function public.assurer_fiche_commerce(p_pro_id text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_pro record;
  v_pt text;
begin
  select * into v_pro from pros where id = p_pro_id;
  if not found then return null; end if;
  if v_pro.partenaire_id is not null then return v_pro.partenaire_id; end if;
  v_pt := 'pt-' || regexp_replace(v_pro.id, '^pro-', '');
  if not exists (select 1 from partenaires where id = v_pt) then
    insert into partenaires (id, nom, adresse, ville, code_postal, email, tel, contact, siret,
                             actif, visible, type, created_at)
    values (v_pt, v_pro.nom, v_pro.adresse, v_pro.ville, v_pro.code_postal, v_pro.email, v_pro.tel,
            v_pro.contact, v_pro.siret, true, false, 'Local', now());
    insert into partenaires_pin (partenaire_id, code_pin)
    values (v_pt, lpad((floor(random() * 10000))::int::text, 4, '0'))
    on conflict (partenaire_id) do nothing;
  elsif exists (select 1 from pros where partenaire_id = v_pt) then
    return null;
  end if;
  update pros set partenaire_id = v_pt where id = v_pro.id;
  return v_pt;
end;
$function$;

-- A5. super_event_composition : même forme ; le PIN n'est rendu qu'au super admin (null sinon).
create or replace function public.super_event_composition(p_se text)
 returns jsonb
 language sql
 security definer
 set search_path to 'public'
as $function$
  SELECT jsonb_build_object(
    'pros', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'pro_id', x.pro_id, 'nom', coalesce(pr.nom, x.pro_id),
        'events', x.n, 'participants', x.parts)
        ORDER BY x.n DESC, pr.nom)
      FROM (
        SELECT e.pro_id, count(*) AS n,
               (SELECT count(DISTINCT p.joueur_id) FROM participations p
                 WHERE p.event_id IN (SELECT id FROM events e2
                                       WHERE e2.super_event_id = p_se AND e2.pro_id = e.pro_id)) AS parts
        FROM events e WHERE e.super_event_id = p_se AND e.pro_id IS NOT NULL
        GROUP BY e.pro_id
      ) x LEFT JOIN pros pr ON pr.id = x.pro_id), '[]'::jsonb),
    'events', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', e.id, 'nom', e.nom, 'module', e.module, 'status', e.status,
        'pro_id', e.pro_id, 'date_d', e.date_d)
        ORDER BY e.date_d NULLS LAST, e.nom)
      FROM events e WHERE e.super_event_id = p_se), '[]'::jsonb),
    'partenaires', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'nom', p.nom,
        'code_pin', case when coalesce(public.est_super_admin(), false)
                         then (select x.code_pin from partenaires_pin x where x.partenaire_id = p.id) end,
        'lots', coalesce(jsonb_array_length(p.lots), 0))
        ORDER BY p.nom)
      FROM partenaires p WHERE p.super_event_id = p_se), '[]'::jsonb),
    'totaux', jsonb_build_object(
      'pros', (SELECT count(DISTINCT pro_id) FROM events
                WHERE super_event_id = p_se AND pro_id IS NOT NULL),
      'events', (SELECT count(*) FROM events WHERE super_event_id = p_se),
      'partenaires', (SELECT count(*) FROM partenaires WHERE super_event_id = p_se))
  );
$function$;

-- A6. Lecture du PIN : super admin, ou pro propriétaire de la fiche commerce. Sinon 42501.
create or replace function public.partenaire_pin_lire(p_partenaire text)
 returns text
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not coalesce(public.est_super_admin(), false) and (
       auth.uid() is null
       or not exists (select 1 from public.pros pr where pr.partenaire_id = p_partenaire and pr.auth_id = auth.uid())
     ) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  return (select x.code_pin from public.partenaires_pin x where x.partenaire_id = p_partenaire);
end
$function$;
revoke all on function public.partenaire_pin_lire(text) from public, anon;
grant execute on function public.partenaire_pin_lire(text) to authenticated, service_role;

-- A7. Tous les PIN d'un coup, pour le dashboard du super admin seulement.
create or replace function public.partenaires_pins_sa()
 returns table(partenaire_id text, code_pin text)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not coalesce(public.est_super_admin(), false) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  return query select x.partenaire_id, x.code_pin from public.partenaires_pin x;
end
$function$;
revoke all on function public.partenaires_pins_sa() from public, anon;
grant execute on function public.partenaires_pins_sa() to authenticated, service_role;

-- A8. Changement du PIN : super admin seulement (comme aujourd'hui : le pro ne peut pas le modifier). 4 chiffres.
create or replace function public.partenaire_pin_definir(p_partenaire text, p_pin text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not coalesce(public.est_super_admin(), false) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  if btrim(coalesce(p_pin, '')) !~ '^[0-9]{4}$' then
    return jsonb_build_object('ok', false, 'raison', 'format', 'message', 'Le PIN fait 4 chiffres.');
  end if;
  if not exists (select 1 from public.partenaires p where p.id = p_partenaire) then
    return jsonb_build_object('ok', false, 'raison', 'introuvable');
  end if;
  insert into public.partenaires_pin (partenaire_id, code_pin, maj_le)
  values (p_partenaire, btrim(p_pin), now())
  on conflict (partenaire_id) do update set code_pin = excluded.code_pin, maj_le = now();
  return jsonb_build_object('ok', true);
end
$function$;
revoke all on function public.partenaire_pin_definir(text, text) from public, anon;
grant execute on function public.partenaire_pin_definir(text, text) to authenticated, service_role;

-- A9. La colonne publique est vidée puis verrouillée : plus aucun PIN ne peut y être écrit.
update public.partenaires set code_pin = null where code_pin is not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'partenaires_code_pin_vide' and conrelid = 'public.partenaires'::regclass) then
    alter table public.partenaires add constraint partenaires_code_pin_vide check (coalesce(code_pin, '') = '');
  end if;
end $$;
comment on column public.partenaires.code_pin is 'VIDE depuis le 10/12/2026 : le PIN caisse est dans partenaires_pin (fonctions partenaire_pin_lire / partenaire_pin_definir).';

-- ═══════════════════ PARTIE B : statistiques joueurs du pro ══════════════════

-- B1. Corps ACTUEL de pro_joueurs_stats (relu en production le 10/12), jamais exposé.
create or replace function public._pro_joueurs_stats_interne(p_pro_id text)
 returns table(id text, genre text, sexe text, age_tranche text, tranche_age text, code_postal text, ville text, optin boolean, optin_date date, events text[], source text, client_type text, first_seen date, last_seen date, gains integer, actif boolean)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with ev as (select e.id from events e where p_pro_id is not null and e.pro_id = p_pro_id),
       ids as (select j.id from joueurs j where j.events && array(select id from ev)
               union select p.joueur_id from participations p where p.event_id in (select id from ev) and p.joueur_id is not null)
  select public.flowin_joueur_ref(j.id), j.genre, j.sexe, j.age_tranche, j.tranche_age, j.code_postal, j.ville,
         j.optin, j.optin_date, j.events, j.source, j.client_type, j.first_seen, j.last_seen, j.gains, j.actif
    from joueurs j where j.id in (select id from ids);
$function$;
revoke all on function public._pro_joueurs_stats_interne(text) from public, anon, authenticated;

-- B2. pro_joueurs_stats : même signature, mêmes colonnes ; super admin ou pro propriétaire. Sinon 42501.
create or replace function public.pro_joueurs_stats(p_pro_id text)
 returns table(id text, genre text, sexe text, age_tranche text, tranche_age text, code_postal text, ville text, optin boolean, optin_date date, events text[], source text, client_type text, first_seen date, last_seen date, gains integer, actif boolean)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not coalesce(public.est_super_admin(), false) and (
       auth.uid() is null
       or not exists (select 1 from public.pros pr where pr.id = p_pro_id and pr.auth_id = auth.uid())
     ) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  return query select * from public._pro_joueurs_stats_interne(p_pro_id);
end
$function$;
revoke all on function public.pro_joueurs_stats(text) from public, anon;
grant execute on function public.pro_joueurs_stats(text) to authenticated, service_role;

commit;

-- ═════════════════════════════ CONTRÔLES (lecture seule) ═════════════════════
-- select count(*) from public.partenaires_pin;                                              -- attendu : 18 (au 10/12)
-- select count(*) from public.partenaires where coalesce(code_pin, '') <> '';               -- attendu : 0
-- select has_table_privilege('anon', 'public.partenaires_pin', 'select');                   -- attendu : false
-- select has_function_privilege('anon', 'public.pro_joueurs_stats(text)', 'execute');       -- attendu : false
-- select has_function_privilege('anon', 'public.partenaire_pin_lire(text)', 'execute');     -- attendu : false
-- select has_function_privilege('anon', 'public.verifier_pin_pro(text,text)', 'execute');   -- attendu : true (caisse)
-- select public.schema_reference_rafraichir();

-- ═════════════════════════════ ROLLBACK (à dérouler tel quel) ════════════════
-- ROLLBACK DÉBUT
-- begin;
-- alter table public.partenaires drop constraint if exists partenaires_code_pin_vide;
-- update public.partenaires p set code_pin = x.code_pin from public.partenaires_pin x where x.partenaire_id = p.id;
-- comment on column public.partenaires.code_pin is null;
-- create or replace function public.verifier_pin_pro(p_token text, p_pin text) returns boolean language sql security definer set search_path to 'public' as $f$
--   select case when partenaire_du_tirage(t.id) is null then true
--     else exists (select 1 from partenaires pa where pa.id = partenaire_du_tirage(t.id) and pa.code_pin = btrim(p_pin)) end
--   from tirages t where t.retrait_token = p_token;
-- $f$;
-- create or replace function public.valider_lot(p_token text, p_pin text default null::text) returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
-- declare v_id bigint; v_pt text; v_lim date; v_du date; v_ev text;
-- begin
--   select id, valable_jusqu_au, event_id into v_id, v_lim, v_ev from tirages where retrait_token = p_token;
--   if not found then return jsonb_build_object('ok', false, 'raison', 'introuvable'); end if;
--   if not public.est_super_admin() and not (v_ev is not null and public.qr_est_proprietaire(v_ev)) then
--     if p_pin is null or length(btrim(p_pin)) = 0 then
--       return jsonb_build_object('ok', false, 'raison', 'pin_requis', 'message', 'Code professionnel requis.');
--     end if;
--     v_pt := partenaire_du_tirage(v_id);
--     if v_pt is null then
--       return jsonb_build_object('ok', false, 'raison', 'pin_requis', 'message', 'Aucun commerce rattache a ce billet : validation par l''equipe Flowin.');
--     end if;
--     if not exists (select 1 from partenaires pa where pa.id = v_pt and coalesce(btrim(pa.code_pin), '') <> '' and pa.code_pin = btrim(p_pin)) then
--       return jsonb_build_object('ok', false, 'raison', 'pin_invalide', 'message', 'Code professionnel incorrect.');
--     end if;
--   end if;
--   v_du := public.date_debut_tirage(v_id);
--   if v_du is not null and v_du > current_date then
--     return jsonb_build_object('ok', false, 'raison', 'pas_encore', 'valable_du', v_du, 'message', 'Valable à partir du ' || to_char(v_du, 'DD/MM/YYYY') || '.');
--   end if;
--   if v_lim is not null and v_lim < current_date then
--     return jsonb_build_object('ok', false, 'raison', 'expire', 'valable_jusqu_au', v_lim, 'message', 'Billet expiré le ' || to_char(v_lim, 'DD/MM/YYYY') || '. Le commerce peut l''accepter quand même.');
--   end if;
--   return public._valider_lot_sans_pin(p_token, null);
-- end $f$;
-- create or replace function public.accepter_ticket_expire(p_token text, p_pin text default null::text) returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $f$
-- declare v_id bigint; v_pt text;
-- begin
--   select id into v_id from tirages where retrait_token = p_token;
--   if not found then return jsonb_build_object('ok', false, 'raison', 'introuvable'); end if;
--   if not public.est_super_admin() then
--     v_pt := partenaire_du_tirage(v_id);
--     if v_pt is null or p_pin is null or not exists (select 1 from partenaires pa where pa.id = v_pt and coalesce(btrim(pa.code_pin), '') <> '' and pa.code_pin = btrim(p_pin)) then
--       return jsonb_build_object('ok', false, 'raison', 'pin_invalide', 'message', 'Code professionnel incorrect.');
--     end if;
--   end if;
--   update tirages set valable_jusqu_au = current_date where id = v_id and valable_jusqu_au < current_date;
--   return public.valider_lot(p_token, p_pin);
-- end $f$;
-- create or replace function public.assurer_fiche_commerce(p_pro_id text) returns text language plpgsql security definer set search_path to 'public' as $f$
-- declare v_pro record; v_pt text;
-- begin
--   select * into v_pro from pros where id = p_pro_id;
--   if not found then return null; end if;
--   if v_pro.partenaire_id is not null then return v_pro.partenaire_id; end if;
--   v_pt := 'pt-' || regexp_replace(v_pro.id, '^pro-', '');
--   if not exists (select 1 from partenaires where id = v_pt) then
--     insert into partenaires (id, nom, adresse, ville, code_postal, email, tel, contact, siret, actif, visible, type, code_pin, created_at)
--     values (v_pt, v_pro.nom, v_pro.adresse, v_pro.ville, v_pro.code_postal, v_pro.email, v_pro.tel, v_pro.contact, v_pro.siret, true, false, 'Local',
--             lpad((floor(random() * 10000))::int::text, 4, '0'), now());
--   elsif exists (select 1 from pros where partenaire_id = v_pt) then
--     return null;
--   end if;
--   update pros set partenaire_id = v_pt where id = v_pro.id;
--   return v_pt;
-- end; $f$;
-- -- super_event_composition : laissée telle quelle (elle rend le PIN au seul super admin, sans danger).
-- drop function if exists public.pro_joueurs_stats(text);
-- create function public.pro_joueurs_stats(p_pro_id text)
--  returns table(id text, genre text, sexe text, age_tranche text, tranche_age text, code_postal text, ville text, optin boolean, optin_date date, events text[], source text, client_type text, first_seen date, last_seen date, gains integer, actif boolean)
--  language sql stable security definer set search_path to 'public' as $f$
--   select * from public._pro_joueurs_stats_interne(p_pro_id);
-- $f$;
-- grant execute on function public.pro_joueurs_stats(text) to anon, authenticated, service_role;
-- drop function if exists public.partenaire_pin_lire(text);
-- drop function if exists public.partenaires_pins_sa();
-- drop function if exists public.partenaire_pin_definir(text, text);
-- -- La table partenaires_pin est gardée (copie de secours) ; à supprimer à la main une fois le retour vérifié.
-- commit;
-- ROLLBACK FIN
