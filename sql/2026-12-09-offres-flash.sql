-- =============================================================================
-- sql/2026-12-09-offres-flash.sql : OFFRES FLASH (maquettes validées par Romain le 09/12/2026)
-- Le commerce lance une offre courte (Invendus, Dernière pièce, Les premiers) avec un horaire.
-- Le Super Admin la met en ligne et choisit les canaux : Carte, Appli, Parcours.
-- Fin automatique à l'heure de fin (aucune tâche planifiée : tout se lit sur now()).
--
-- Droits (RLS) :
--   - Super Admin : tout (lecture, création, modification, suppression).
--   - Pro : lit et crée les siennes ; une offre créée par un pro part toujours « À valider »
--     avec les canaux par défaut (trigger) ; il l'arrête par la RPC arreter_offre_flash.
--   - Public (anon et connectés) : lit seulement les offres « En ligne » dans leur horaire.
--   - Carte publique : RPC offres_flash_carte (offres en ligne, canal Carte, avec la position
--     du commerce ; la clé = md5(pro_id), la même que carte_commerces_publique_v2).
-- Idempotent. Rollback en pied de fichier.
-- =============================================================================

begin;

create table if not exists public.offres_flash (
  id                  uuid primary key default gen_random_uuid(),
  pro_id              text not null references public.pros(id) on delete cascade,
  type                text not null check (type in ('invendus', 'derniere_piece', 'premiers')),
  texte               text not null check (char_length(btrim(texte)) between 3 and 120),
  debut               timestamptz not null,
  fin                 timestamptz not null,
  limite              integer check (limite is null or limite between 1 and 10000),
  diffusion_carte     boolean not null default true,
  diffusion_appli     boolean not null default true,
  diffusion_parcours  boolean not null default false,
  statut              text not null default 'a_valider' check (statut in ('a_valider', 'en_ligne')),
  cree_par            uuid default auth.uid(),
  created_at          timestamptz not null default now(),
  constraint offres_flash_horaire check (fin > debut and fin <= debut + interval '24 hours')
);
create index if not exists offres_flash_pro_idx on public.offres_flash (pro_id, fin desc);
create index if not exists offres_flash_fin_idx on public.offres_flash (fin desc);

alter table public.offres_flash enable row level security;
revoke all on public.offres_flash from anon, authenticated;
grant select on public.offres_flash to anon;
grant select, insert, update, delete on public.offres_flash to authenticated;

-- Super Admin : tout.
drop policy if exists offres_flash_sa on public.offres_flash;
create policy offres_flash_sa on public.offres_flash
  for all to authenticated
  using (coalesce(public.est_super_admin(), false))
  with check (coalesce(public.est_super_admin(), false));

-- Pro : lit les siennes.
drop policy if exists offres_flash_pro_lecture on public.offres_flash;
create policy offres_flash_pro_lecture on public.offres_flash
  for select to authenticated
  using (exists (select 1 from public.pros p where p.id = offres_flash.pro_id and p.auth_id = auth.uid()));

-- Pro : crée les siennes (statut et canaux imposés par le trigger ci-dessous).
drop policy if exists offres_flash_pro_creation on public.offres_flash;
create policy offres_flash_pro_creation on public.offres_flash
  for insert to authenticated
  with check (exists (select 1 from public.pros p where p.id = offres_flash.pro_id and p.auth_id = auth.uid()));

-- Public : seulement les offres en ligne, dans leur horaire.
drop policy if exists offres_flash_public on public.offres_flash;
create policy offres_flash_public on public.offres_flash
  for select to anon, authenticated
  using (statut = 'en_ligne' and now() >= debut and now() < fin);

-- Création par un pro : toujours « À valider », canaux par défaut, 3 offres non terminées au plus.
create or replace function public._offres_flash_avant_insertion()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
begin
  new.texte := btrim(new.texte);
  if coalesce(est_super_admin(), false) then return new; end if;
  new.statut := 'a_valider';
  new.diffusion_carte := true;
  new.diffusion_appli := true;
  new.diffusion_parcours := false;
  new.cree_par := auth.uid();
  if new.fin <= now() then raise exception 'fin passee' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('offres_flash:' || new.pro_id));
  if (select count(*) from offres_flash o where o.pro_id = new.pro_id and o.fin > now()) >= 3 then
    raise exception 'limite: 3 offres flash en cours' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public._offres_flash_avant_insertion() from public, anon, authenticated;

drop trigger if exists offres_flash_avant_insertion on public.offres_flash;
create trigger offres_flash_avant_insertion before insert on public.offres_flash
  for each row execute function public._offres_flash_avant_insertion();

-- Arrêter une offre (pro propriétaire ou Super Admin) : elle passe dans « Terminées ».
create or replace function public.arreter_offre_flash(p_id uuid)
returns boolean
language plpgsql security definer
set search_path to 'public'
as $$
declare v_pro text;
begin
  select pro_id into v_pro from offres_flash where id = p_id;
  if v_pro is null then return false; end if;
  if not (coalesce(est_super_admin(), false)
          or exists (select 1 from pros p where p.id = v_pro and p.auth_id = auth.uid())) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  update offres_flash
     set debut = least(debut, now() - interval '1 second'), fin = now()
   where id = p_id and fin > now();
  return found;
end $$;
revoke all on function public.arreter_offre_flash(uuid) from public, anon;
grant execute on function public.arreter_offre_flash(uuid) to authenticated;

-- Carte publique : offres en ligne, canal Carte, dans leur horaire, avec la position du commerce.
create or replace function public.offres_flash_carte()
returns table (id uuid, cle text, commerce text, adresse text, lat double precision, lng double precision,
               type text, texte text, debut timestamptz, fin timestamptz, limite integer)
language sql stable security definer
set search_path to 'public'
as $$
  select o.id, md5(o.pro_id),
         coalesce(nullif(p.nom_commercial, ''), nullif(p.nom, ''), '[commerce à compléter]'),
         coalesce(g.adresse, nullif(p.adresse, '')),
         g.lat, g.lng, o.type, o.texte, o.debut, o.fin, o.limite
    from offres_flash o
    join pros p on p.id = o.pro_id
    cross join lateral (
      select avg(e.lat) lat, avg(e.lng) lng, max(nullif(e.adresse, '')) adresse
        from events e
       where e.pro_id = o.pro_id and e.lat is not null and e.lng is not null
         and e.status in ('live', 'upcoming')
    ) g
   where o.statut = 'en_ligne' and o.diffusion_carte
     and now() >= o.debut and now() < o.fin
     and g.lat is not null and g.lng is not null
   order by o.fin
   limit 200
$$;
revoke all on function public.offres_flash_carte() from public;
grant execute on function public.offres_flash_carte() to anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- =============================================================================
-- ROLLBACK
-- =============================================================================
-- begin;
-- drop function if exists public.offres_flash_carte();
-- drop function if exists public.arreter_offre_flash(uuid);
-- drop trigger if exists offres_flash_avant_insertion on public.offres_flash;
-- drop function if exists public._offres_flash_avant_insertion();
-- drop table if exists public.offres_flash;
-- commit;
