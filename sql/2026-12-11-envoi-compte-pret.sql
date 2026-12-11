-- 11/12/2026 · Super Admin, Commercial › Diffusion : ENVOI de l'e-mail « <Prénom>, ton compte Flowin est prêt ».
-- Journal d'envoi par joueur + définition des campagnes, pour la fonction supabase/functions/envoi-compte-pret.
--
-- NON APPLIQUÉ. À passer en production seulement sur l'accord de Romain, APRÈS
-- sql/2026-12-09-liens-compte-participant.sql (table liens_compte_joueur, elle aussi non appliquée).
-- Testé sur PostgreSQL 16 local avec des tables factices (joueurs, participations, events, super_events).
-- Rollback en bas du fichier. Rejouable (if not exists, create or replace).
--
-- Principe :
--   * campagnes_compte : une ligne par campagne ; elle désigne l'événement (super event et/ou pro organisateur).
--     Le NOM de l'événement est lu en base (super_events.nom), jamais écrit dans le code.
--   * liens_compte_joueur reçoit le journal : tentative, envoyé le, identifiant du message, erreur.
--   * Un joueur ne reçoit JAMAIS deux fois la même campagne : avant chaque envoi, la fonction « réserve » le
--     joueur (envoi_tente_le). Un joueur réservé sans résultat (arrêt brutal) devient « incertain » : il n'est
--     pas renvoyé automatiquement. Une erreur n'est pas renvoyée automatiquement non plus.
--   * Qui reçoit : relu ici, en base. Exclus : inconnu, hors campagne (aucune participation à l'événement),
--     sans e-mail, sans consentement (joueurs.optin), désinscrit, adresse de test, doublon d'adresse, déjà envoyé.
--   * Les fonctions d'envoi sont réservées à la clé service (appelées par la fonction Edge, qui a vérifié le
--     Super Admin). Deux fonctions de lecture / relance sont réservées au Super Admin.

-- ═════════ 1. Campagnes ═════════
create table if not exists public.campagnes_compte (
  campagne text primary key,
  super_event_id text,                 -- participants des animations de ce super event
  pro_id text,                         -- et / ou participants des animations de ce pro (organisateur)
  nom_evenement text,                  -- facultatif : remplace super_events.nom dans l'e-mail
  liaison text not null default 'à',   -- petit mot avant le nom : « à », « au », « aux »
  active boolean not null default true,
  cree_le timestamptz not null default now(),
  constraint campagnes_compte_cible check (super_event_id is not null or pro_id is not null),
  constraint campagnes_compte_liaison check (char_length(liaison) between 1 and 6)
);
alter table public.campagnes_compte enable row level security;
-- Aucune policy : lecture et écriture seulement par les fonctions ci-dessous (ou la clé service).
revoke all on public.campagnes_compte from public, anon, authenticated;
revoke truncate on public.campagnes_compte from public, anon, authenticated;

-- ═════════ 2. Journal d'envoi (sur la table des liens : une ligne par campagne et par joueur) ═════════
alter table public.liens_compte_joueur
  add column if not exists envoi_tente_le timestamptz,
  add column if not exists envoye_le timestamptz,
  add column if not exists message_id text,
  add column if not exists erreur text,
  add column if not exists nb_tentatives int not null default 0;
revoke all on public.liens_compte_joueur from public, anon, authenticated;
revoke truncate on public.liens_compte_joueur from public, anon, authenticated;

-- ═════════ 3. Adresse de test (même règle que estTest dans admin/lib/compteParticipant.ts : garder les deux d'accord) ═════════
create or replace function public._compte_pret_est_test(p_email text, p_prenom text, p_nom text)
 returns boolean language sql immutable set search_path to 'public'
as $function$
  select coalesce(
    lower(coalesce(p_email, '')) like '%test%'
    or lower(coalesce(p_email, '')) like 'flowinevent%'
    or lower(coalesce(p_email, '')) like '%flowin.%'
    or lower(coalesce(p_email, '')) ~ '@(exemple|example|mailinator|yopmail)\.'
    or lower(btrim(coalesce(p_prenom, ''))) like 'test%'
    or lower(btrim(coalesce(p_nom, ''))) like 'test%', false)
$function$;
revoke all on function public._compte_pret_est_test(text, text, text) from public, anon, authenticated;

-- ═════════ 4. Interne : chaque joueur demandé, avec le motif qui l'écarte (null = peut partir) ═════════
create or replace function public._compte_pret_candidats(p_campagne text, p_joueurs uuid[])
 returns table(joueur_id uuid, prenom text, nom text, email text, motif text)
 language sql stable security definer set search_path to 'public'
as $function$
  with c as (select * from campagnes_compte where campagne = p_campagne and active),
  ids as (select distinct x as id from unnest(p_joueurs) x where x is not null),
  j as (
    select i.id, jo.id as connu,
           btrim(coalesce(jo.prenom, '')) as prenom, btrim(coalesce(jo.nom, '')) as nom,
           lower(btrim(coalesce(jo.email, ''))) as email, jo.optin,
           l.envoye_le, l.envoi_tente_le, l.erreur, l.desinscrit_le,
           exists (select 1 from participations p join events e on e.id = p.event_id cross join c
                    where p.joueur_id = i.id
                      and ((c.pro_id is not null and e.pro_id = c.pro_id)
                        or (c.super_event_id is not null and e.super_event_id = c.super_event_id))) as membre
      from ids i
      left join joueurs jo on jo.id = i.id
      left join liens_compte_joueur l on l.campagne = p_campagne and l.joueur_id = i.id
  ),
  m as (
    select j.*, case
        when j.connu is null then 'inconnu'
        when not j.membre then 'hors_campagne'
        when j.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then 'sans_email'
        when j.optin is not true then 'sans_consentement'
        when j.desinscrit_le is not null then 'desinscrit'
        when _compte_pret_est_test(j.email, j.prenom, j.nom) then 'test'
        when j.envoye_le is not null then 'envoye'
        when j.erreur is not null then 'erreur'
        when j.envoi_tente_le is not null then 'incertain'
        -- la même adresse a déjà été servie (ou est en cours) par une autre fiche joueur de la campagne
        when exists (select 1 from liens_compte_joueur l2 join joueurs j2 on j2.id = l2.joueur_id
                      where l2.campagne = p_campagne and l2.joueur_id <> j.id and l2.envoi_tente_le is not null
                        and lower(btrim(coalesce(j2.email, ''))) = j.email) then 'doublon'
      end as motif0
    from j
  )
  select m.id, m.prenom, m.nom, m.email,
         coalesce(m.motif0, case when row_number() over (partition by m.email, (m.motif0 is null) order by m.id) > 1 then 'doublon' end)
    from m
$function$;
revoke all on function public._compte_pret_candidats(text, uuid[]) from public, anon, authenticated;

-- ═════════ 5. État d'une campagne pour une liste de joueurs (clé service) : sert au mode à blanc ═════════
create or replace function public.compte_pret_etat(p_campagne text, p_joueurs uuid[])
 returns jsonb
 language plpgsql stable security definer set search_path to 'public'
as $function$
declare v_nom text; v_liaison text; v jsonb;
begin
  select coalesce(nullif(btrim(c.nom_evenement), ''), nullif(btrim(se.nom), '')), c.liaison into v_nom, v_liaison
    from campagnes_compte c left join super_events se on se.id = c.super_event_id
   where c.campagne = p_campagne and c.active;
  if not found then raise exception 'campagne inconnue' using errcode = 'P0002'; end if;
  select jsonb_build_object(
      'a_envoyer', count(*) filter (where k.motif is null),
      'envoyes', count(*) filter (where k.motif = 'envoye'),
      'erreurs', count(*) filter (where k.motif = 'erreur'),
      'incertains', count(*) filter (where k.motif = 'incertain'),
      'exclus', jsonb_build_object(
        'sans_consentement', count(*) filter (where k.motif = 'sans_consentement'),
        'sans_email', count(*) filter (where k.motif = 'sans_email'),
        'desinscrit', count(*) filter (where k.motif = 'desinscrit'),
        'test', count(*) filter (where k.motif = 'test'),
        'doublon', count(*) filter (where k.motif = 'doublon'),
        'hors_campagne', count(*) filter (where k.motif = 'hors_campagne'),
        'inconnu', count(*) filter (where k.motif = 'inconnu')))
    into v from _compte_pret_candidats(p_campagne, p_joueurs) k;
  return v || jsonb_build_object('campagne', p_campagne, 'nom_evenement', v_nom, 'liaison', v_liaison);
end
$function$;
revoke all on function public.compte_pret_etat(text, uuid[]) from public, anon, authenticated;
grant execute on function public.compte_pret_etat(text, uuid[]) to service_role;

-- ═════════ 6. Réserver les prochains joueurs à servir (clé service). Crée ou prolonge leur lien de 30 jours. ═════════
-- Le verrou de transaction empêche deux appels simultanés (deux onglets) de réserver le même joueur.
create or replace function public.compte_pret_reserver(p_campagne text, p_joueurs uuid[], p_max int)
 returns table(joueur_id uuid, prenom text, nom text, email text, jeton text)
 language plpgsql security definer set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  if not exists (select 1 from campagnes_compte c where c.campagne = p_campagne and c.active) then
    raise exception 'campagne inconnue' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext('compte-pret:' || p_campagne));
  return query
  with choisis as (
    select k.joueur_id, k.prenom, k.nom, k.email
      from _compte_pret_candidats(p_campagne, p_joueurs) k
     where k.motif is null
     order by k.prenom, k.nom, k.joueur_id
     limit greatest(0, least(coalesce(p_max, 0), 50))
  ),
  pose as (
    insert into liens_compte_joueur as l (joueur_id, campagne, envoi_tente_le, nb_tentatives)
    select ch.joueur_id, p_campagne, now(), 1 from choisis ch
    on conflict (campagne, joueur_id) do update
      set envoi_tente_le = now(),
          nb_tentatives = l.nb_tentatives + 1,
          jeton = case when l.expire_le < now() then replace(gen_random_uuid()::text, '-', '') else l.jeton end,
          expire_le = now() + interval '30 days'
    returning l.joueur_id, l.jeton
  )
  select ch.joueur_id, ch.prenom, ch.nom, ch.email, po.jeton
    from choisis ch join pose po on po.joueur_id = ch.joueur_id
   order by ch.prenom, ch.nom, ch.joueur_id;
end
$function$;
revoke all on function public.compte_pret_reserver(text, uuid[], int) from public, anon, authenticated;
grant execute on function public.compte_pret_reserver(text, uuid[], int) to service_role;

-- ═════════ 7. Noter le résultat d'un envoi (clé service). Une ligne déjà envoyée ne change plus. ═════════
create or replace function public.compte_pret_marquer(p_campagne text, p_joueur uuid, p_message_id text, p_erreur text)
 returns boolean
 language plpgsql security definer set search_path to 'public'
as $function$
declare v_n int;
begin
  update liens_compte_joueur
     set envoye_le = case when nullif(btrim(coalesce(p_erreur, '')), '') is null then now() end,
         message_id = nullif(left(coalesce(p_message_id, ''), 200), ''),
         erreur = nullif(left(btrim(coalesce(p_erreur, '')), 300), '')
   where campagne = p_campagne and joueur_id = p_joueur and envoye_le is null and envoi_tente_le is not null;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$function$;
revoke all on function public.compte_pret_marquer(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.compte_pret_marquer(text, uuid, text, text) to service_role;

-- ═════════ 8. Rendre des joueurs réservés mais NON tentés (plafond du jour, arrêt demandé) (clé service) ═════════
create or replace function public.compte_pret_liberer(p_campagne text, p_joueurs uuid[])
 returns int
 language plpgsql security definer set search_path to 'public'
as $function$
declare v_n int;
begin
  update liens_compte_joueur
     set envoi_tente_le = null, nb_tentatives = greatest(0, nb_tentatives - 1)
   where campagne = p_campagne and joueur_id = any(p_joueurs)
     and envoye_le is null and erreur is null and envoi_tente_le is not null;
  get diagnostics v_n = row_count;
  return v_n;
end
$function$;
revoke all on function public.compte_pret_liberer(text, uuid[]) from public, anon, authenticated;
grant execute on function public.compte_pret_liberer(text, uuid[]) to service_role;

-- ═════════ 9. Super Admin : lire le journal d'une campagne ═════════
create or replace function public.sa_compte_pret_journal(p_campagne text)
 returns table(joueur_id uuid, envoi_tente_le timestamptz, envoye_le timestamptz, message_id text, erreur text, nb_tentatives int, nb_ouvertures int, desinscrit_le timestamptz)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not coalesce(public.est_super_admin(), false) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  return query select l.joueur_id, l.envoi_tente_le, l.envoye_le, l.message_id, l.erreur, l.nb_tentatives, l.nb_ouvertures, l.desinscrit_le
    from liens_compte_joueur l where l.campagne = p_campagne and l.envoi_tente_le is not null
   order by l.envoi_tente_le;
end
$function$;
revoke all on function public.sa_compte_pret_journal(text) from public, anon;
grant execute on function public.sa_compte_pret_journal(text) to authenticated, service_role;

-- ═════════ 10. Super Admin : remettre en file les ERREURS (et, sur demande explicite, les incertains) ═════════
-- Les incertains ont peut-être reçu l'e-mail : ne les relancer qu'après avoir vérifié la boîte d'envoi.
create or replace function public.sa_compte_pret_relancer(p_campagne text, p_incertains boolean default false)
 returns int
 language plpgsql security definer set search_path to 'public'
as $function$
declare v_n int;
begin
  if not coalesce(public.est_super_admin(), false) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  update liens_compte_joueur
     set envoi_tente_le = null, erreur = null
   where campagne = p_campagne and envoye_le is null and envoi_tente_le is not null
     and (erreur is not null or coalesce(p_incertains, false));
  get diagnostics v_n = row_count;
  return v_n;
end
$function$;
revoke all on function public.sa_compte_pret_relancer(text, boolean) from public, anon;
grant execute on function public.sa_compte_pret_relancer(text, boolean) to authenticated, service_role;

-- ═════════ 11. Ligne de la campagne (donnée, pas du code). Le nom affiché vient de super_events.nom. ═════════
-- Identifiants repris de admin/lib/compteParticipant.ts (CAMPAGNE_COMPTE_PRET, PRO_ORGANISATEUR) et de son en-tête.
-- À RELIRE AVANT D'APPLIQUER : vérifier que super_events.nom est bien le nom voulu dans l'e-mail.
insert into public.campagnes_compte (campagne, super_event_id, pro_id, liaison)
values ('compte-pret-nds-2026', 'se-nds-2026', 'pro-vence', 'aux')
on conflict (campagne) do nothing;

notify pgrst, 'reload schema';

-- ═════════ ROLLBACK (jamais exécuté automatiquement) ═════════
-- drop function if exists public.sa_compte_pret_relancer(text, boolean);
-- drop function if exists public.sa_compte_pret_journal(text);
-- drop function if exists public.compte_pret_liberer(text, uuid[]);
-- drop function if exists public.compte_pret_marquer(text, uuid, text, text);
-- drop function if exists public.compte_pret_reserver(text, uuid[], int);
-- drop function if exists public.compte_pret_etat(text, uuid[]);
-- drop function if exists public._compte_pret_candidats(text, uuid[]);
-- drop function if exists public._compte_pret_est_test(text, text, text);
-- alter table public.liens_compte_joueur
--   drop column if exists envoi_tente_le, drop column if exists envoye_le, drop column if exists message_id,
--   drop column if exists erreur, drop column if exists nb_tentatives;
-- drop table if exists public.campagnes_compte;
