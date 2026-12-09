-- 09/12/2026 · Super Admin, Commercial › Diffusion : e-mail « <Prénom>, ton compte Flowin est prêt » (Nuits du Sud 2026).
-- Lien de connexion PERSONNEL au compte participant, valable 30 jours (le lien Supabase par e-mail expire en 1 h :
-- il ne peut pas servir dans un PDF). Le jeton remplace la demande de lien : il désigne le joueur, comme la
-- connexion par lien e-mail existante (lib/connexionJoueur.ts) qui mémorise l'id du joueur dans le téléphone.
-- Lien de désinscription : même jeton, passe joueurs.optin à false.
-- NON APPLIQUÉ : à passer en production seulement sur l'accord de Romain, au moment de préparer l'envoi réel.
-- Rollback en bas du fichier.

create table if not exists public.liens_compte_joueur (
  jeton text primary key default replace(gen_random_uuid()::text, '-', ''),
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  campagne text not null,
  cree_le timestamptz not null default now(),
  expire_le timestamptz not null default now() + interval '30 days',
  nb_ouvertures int not null default 0,
  derniere_ouverture timestamptz,
  desinscrit_le timestamptz
);
create unique index if not exists liens_compte_joueur_campagne_joueur on public.liens_compte_joueur (campagne, joueur_id);
alter table public.liens_compte_joueur enable row level security;
-- Aucune policy : lecture et écriture seulement par les fonctions ci-dessous.
revoke all on public.liens_compte_joueur from public, anon, authenticated;

-- 1. Super Admin : crée (ou reprend s'il est encore valable) le lien de chaque joueur d'une campagne.
create or replace function public.sa_liens_compte(p_campagne text, p_joueurs uuid[])
 returns table(joueur_id uuid, jeton text, expire_le timestamptz)
 language plpgsql security definer set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  if not coalesce(public.est_super_admin(), false) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  insert into liens_compte_joueur (joueur_id, campagne)
  select distinct j from unnest(p_joueurs) j where j is not null
  on conflict (campagne, joueur_id) do update
    set jeton = case when liens_compte_joueur.expire_le < now() then replace(gen_random_uuid()::text, '-', '') else liens_compte_joueur.jeton end,
        expire_le = case when liens_compte_joueur.expire_le < now() then now() + interval '30 days' else liens_compte_joueur.expire_le end;
  return query select l.joueur_id, l.jeton, l.expire_le from liens_compte_joueur l
    where l.campagne = p_campagne and l.joueur_id = any(p_joueurs);
end
$function$;
revoke all on function public.sa_liens_compte(text, uuid[]) from public, anon;
grant execute on function public.sa_liens_compte(text, uuid[]) to authenticated, service_role;

-- 2. Participant (anonyme) : ouvre son compte avec le jeton. Rien si inconnu ou expiré.
create or replace function public.joueur_par_lien(p_jeton text)
 returns table(id uuid, prenom text, email text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare v_joueur uuid;
begin
  update liens_compte_joueur set nb_ouvertures = nb_ouvertures + 1, derniere_ouverture = now()
   where jeton = p_jeton and expire_le > now()
   returning joueur_id into v_joueur;
  if v_joueur is null then return; end if;
  return query select j.id, j.prenom, j.email from joueurs j where j.id = v_joueur;
end
$function$;
revoke all on function public.joueur_par_lien(text) from public;
grant execute on function public.joueur_par_lien(text) to anon, authenticated, service_role;

-- 3. Désinscription (anonyme, lien en bas de l'e-mail) : valable même après les 30 jours.
create or replace function public.desinscrire_par_lien(p_jeton text)
 returns boolean
 language plpgsql security definer set search_path to 'public'
as $function$
declare v_joueur uuid;
begin
  update liens_compte_joueur set desinscrit_le = coalesce(desinscrit_le, now())
   where jeton = p_jeton returning joueur_id into v_joueur;
  if v_joueur is null then return false; end if;
  update joueurs set optin = false where id = v_joueur;
  return true;
end
$function$;
revoke all on function public.desinscrire_par_lien(text) from public;
grant execute on function public.desinscrire_par_lien(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

-- ═════════ ROLLBACK (jamais exécuté automatiquement) ═════════
-- drop function if exists public.desinscrire_par_lien(text);
-- drop function if exists public.joueur_par_lien(text);
-- drop function if exists public.sa_liens_compte(text, uuid[]);
-- drop table if exists public.liens_compte_joueur;
