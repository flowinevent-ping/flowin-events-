-- ETAT : INSTALLE en production le 13/12/2026 par l'agent principal (3 migrations). Fichier de reference, ne pas reappliquer a l'aveugle.
-- =============================================================================
-- sql/2026-12-13-offres-flash-v2.sql : OFFRES FLASH COMPLÈTES, FAVORIS, FICHE COMMERCE, ALERTE (13/12/2026)
-- Additif et idempotent : aucune donnée supprimée.
--  1. offres_flash : produit, categorie, quantite, quantite_restante, prix, prevenir_favoris.
--  2. Pilote : une offre créée par un pro est EN LIGNE tout de suite (Carte + Appli, pas Parcours) ;
--     le Super Admin garde la main (il peut couper un canal ou retirer l'offre).
--  3. joueurs_favoris + RPC favoris_ajouter / favoris_retirer / favoris_lister (le joueur est identifié par
--     son identifiant gardé dans le téléphone, comme mes_lots / moi_profil).
--  4. offres_flash_carte_v2 (colonnes en plus ; l'ancienne reste) et commerce_public(p_cle) : fiche publique du commerce.
--  5. Pro : prolonger_offre_flash, ajuster_offre_flash (quantité restante).
--  6. Alerte : trigger après insertion -> push-envoyer (mode flash) ; push_flash_a_envoyer(offre).
-- =============================================================================
begin;

alter table public.offres_flash
  add column if not exists produit text,
  add column if not exists categorie text,
  add column if not exists quantite integer,
  add column if not exists quantite_restante integer,
  add column if not exists prix text,
  add column if not exists prevenir_favoris boolean not null default false;

alter table public.offres_flash drop constraint if exists offres_flash_v2_champs;
alter table public.offres_flash add constraint offres_flash_v2_champs check (
  (produit is null or char_length(btrim(produit)) between 1 and 80)
  and (prix is null or char_length(prix) <= 40)
  and (categorie is null or char_length(categorie) <= 30)
  and (quantite is null or quantite between 1 and 10000)
  and (quantite_restante is null or quantite_restante >= 0)
);

-- Pilote : en ligne tout de suite. Le Super Admin garde ses valeurs.
create or replace function public._offres_flash_avant_insertion()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $$
begin
  new.texte := btrim(new.texte);
  new.produit := nullif(btrim(coalesce(new.produit, '')), '');
  new.prix := nullif(btrim(coalesce(new.prix, '')), '');
  if new.quantite is not null and new.quantite_restante is null then new.quantite_restante := new.quantite; end if;
  if coalesce(est_super_admin(), false) then return new; end if;
  new.statut := 'en_ligne';
  new.diffusion_carte := true;
  new.diffusion_appli := true;
  new.diffusion_parcours := false;
  new.cree_par := auth.uid();
  new.quantite_restante := new.quantite;
  if new.fin <= now() then raise exception 'fin passee' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('offres_flash:' || new.pro_id));
  if (select count(*) from offres_flash o where o.pro_id = new.pro_id and o.fin > now()) >= 3 then
    raise exception 'limite: 3 offres flash en cours' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public._offres_flash_avant_insertion() from public, anon, authenticated;

-- Favoris du participant.
create table if not exists public.joueurs_favoris (
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  pro_id    text not null references public.pros(id) on delete cascade,
  cree_le   timestamptz not null default now(),
  primary key (joueur_id, pro_id)
);
create index if not exists joueurs_favoris_pro_idx on public.joueurs_favoris (pro_id);
alter table public.joueurs_favoris enable row level security;
revoke all on public.joueurs_favoris from public, anon, authenticated;

create or replace function public.favoris_ajouter(p_joueur_id uuid, p_cle text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_pro text;
begin
  if p_joueur_id is null or coalesce(p_cle, '') = '' then return jsonb_build_object('ok', false, 'raison', 'parametres'); end if;
  if not exists (select 1 from joueurs j where j.id = p_joueur_id) then return jsonb_build_object('ok', false, 'raison', 'joueur'); end if;
  select p.id into v_pro from pros p where md5(p.id) = p_cle limit 1;
  if v_pro is null then return jsonb_build_object('ok', false, 'raison', 'commerce'); end if;
  if (select count(*) from joueurs_favoris f where f.joueur_id = p_joueur_id) >= 100 then return jsonb_build_object('ok', false, 'raison', 'limite'); end if;
  insert into joueurs_favoris (joueur_id, pro_id) values (p_joueur_id, v_pro) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.favoris_retirer(p_joueur_id uuid, p_cle text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_joueur_id is null or coalesce(p_cle, '') = '' then return jsonb_build_object('ok', false, 'raison', 'parametres'); end if;
  delete from joueurs_favoris f using pros p where f.joueur_id = p_joueur_id and f.pro_id = p.id and md5(p.id) = p_cle;
  return jsonb_build_object('ok', true);
end $$;

-- Liste des favoris du joueur : offre flash en cours en premier. Rien de personnel renvoyé.
create or replace function public.favoris_lister(p_joueur_id uuid)
returns table (cle text, nom text, adresse text, logo text, flash_id uuid, flash_texte text, flash_fin timestamptz, flash_restante integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select md5(p.id),
         coalesce(nullif(p.nom_commercial, ''), nullif(p.nom, ''), '[commerce à compléter]'),
         coalesce((select max(nullif(e.adresse, '')) from events e where e.pro_id = p.id), nullif(p.adresse, '')),
         (select max(nullif(e.photo_url, '')) from events e where e.pro_id = p.id),
         o.id, o.texte, o.fin, o.quantite_restante
    from joueurs_favoris f
    join pros p on p.id = f.pro_id
    left join lateral (
      select * from offres_flash x where x.pro_id = p.id and x.statut = 'en_ligne'
         and now() >= x.debut and now() < x.fin and (x.diffusion_carte or x.diffusion_appli)
       order by x.fin limit 1
    ) o on true
   where p_joueur_id is not null and f.joueur_id = p_joueur_id
   order by (o.id is null), f.cree_le desc
   limit 100
$$;

create or replace function public.favori_est(p_joueur_id uuid, p_cle text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from joueurs_favoris f join pros p on p.id = f.pro_id
                  where f.joueur_id = p_joueur_id and md5(p.id) = p_cle);
$$;

-- Carte : colonnes en plus (produit, categorie, quantités, prix).
-- Nouvelle fonction (l'ancienne offres_flash_carte() reste en place, sans DROP).
create or replace function public.offres_flash_carte_v2()
returns table (id uuid, cle text, commerce text, adresse text, lat double precision, lng double precision,
               type text, texte text, debut timestamptz, fin timestamptz, limite integer,
               produit text, categorie text, quantite integer, quantite_restante integer, prix text)
language sql stable security definer
set search_path to 'public'
as $$
  select o.id, md5(o.pro_id),
         coalesce(nullif(p.nom_commercial, ''), nullif(p.nom, ''), '[commerce à compléter]'),
         coalesce(g.adresse, nullif(p.adresse, '')),
         g.lat, g.lng, o.type, o.texte, o.debut, o.fin, o.limite,
         o.produit, o.categorie, o.quantite, o.quantite_restante, o.prix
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
revoke all on function public.offres_flash_carte_v2() from public;
grant execute on function public.offres_flash_carte_v2() to anon, authenticated;

-- Fiche publique du commerce (clé = md5(pro_id)).
create or replace function public.commerce_public(p_cle text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_p record; v_g record; v_offres jsonb;
begin
  if coalesce(p_cle, '') = '' then return null; end if;
  select p.id, coalesce(nullif(p.nom_commercial, ''), nullif(p.nom, ''), '[commerce à compléter]') nom, p.secteur, p.adresse
    into v_p from pros p where md5(p.id) = p_cle limit 1;
  if v_p.id is null then return null; end if;
  select avg(e.lat) lat, avg(e.lng) lng, max(nullif(e.adresse, '')) adresse, max(nullif(e.photo_url, '')) logo,
         max(nullif(e.horaires, '')) horaires,
         coalesce(max(case when e.super_event_id is null and e.status = 'live' then '/jouer?ev=' || e.id end),
                  max(case when e.super_event_id is not null and e.status = 'live' then '/se/' || e.super_event_id end)) lien_jeu,
         max(nullif(e.gain_immediat, '')) lot
    into v_g from events e
   where e.pro_id = v_p.id and e.status in ('live', 'upcoming') and (e.date_f is null or e.date_f >= current_date);
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'type', o.type, 'texte', o.texte, 'produit', o.produit,
           'categorie', o.categorie, 'prix', o.prix, 'quantite', o.quantite, 'restante', o.quantite_restante,
           'limite', o.limite, 'debut', o.debut, 'fin', o.fin) order by o.fin), '[]'::jsonb)
    into v_offres from offres_flash o
   where o.pro_id = v_p.id and o.statut = 'en_ligne' and now() >= o.debut and now() < o.fin
     and (o.diffusion_carte or o.diffusion_appli);
  return jsonb_build_object('cle', p_cle, 'nom', v_p.nom, 'categorie', v_p.secteur,
    'adresse', coalesce(v_g.adresse, nullif(v_p.adresse, '')), 'lat', v_g.lat, 'lng', v_g.lng,
    'logo', v_g.logo, 'horaires', v_g.horaires, 'lien_jeu', v_g.lien_jeu, 'lot', v_g.lot,
    'offres', v_offres, 'maintenant', now());
end $$;
revoke all on function public.commerce_public(text) from public;
grant execute on function public.commerce_public(text) to anon, authenticated;

revoke all on function public.favoris_ajouter(uuid, text), public.favoris_retirer(uuid, text),
  public.favoris_lister(uuid), public.favori_est(uuid, text) from public;
grant execute on function public.favoris_ajouter(uuid, text), public.favoris_retirer(uuid, text),
  public.favoris_lister(uuid), public.favori_est(uuid, text) to anon, authenticated;

-- Pro : prolonger (nouvelle fin <= début + 24 h) et ajuster la quantité restante.
create or replace function public.prolonger_offre_flash(p_id uuid, p_minutes integer)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v record; v_fin timestamptz;
begin
  select o.id, o.pro_id, o.debut, o.fin into v from offres_flash o where o.id = p_id;
  if v.id is null then return null; end if;
  if not (coalesce(est_super_admin(), false)
          or exists (select 1 from pros p where p.id = v.pro_id and p.auth_id = auth.uid())) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  if v.fin <= now() or p_minutes is null or p_minutes < 1 then return null; end if;
  v_fin := least(v.fin + make_interval(mins => least(p_minutes, 1440)), v.debut + interval '24 hours');
  if v_fin <= v.fin then return null; end if;
  update offres_flash set fin = v_fin where id = p_id;
  return v_fin;
end $$;
revoke all on function public.prolonger_offre_flash(uuid, integer) from public, anon;
grant execute on function public.prolonger_offre_flash(uuid, integer) to authenticated;

create or replace function public.ajuster_offre_flash(p_id uuid, p_restante integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_pro text;
begin
  select pro_id into v_pro from offres_flash where id = p_id;
  if v_pro is null then return false; end if;
  if not (coalesce(est_super_admin(), false)
          or exists (select 1 from pros p where p.id = v_pro and p.auth_id = auth.uid())) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  update offres_flash set quantite_restante = greatest(0, least(coalesce(p_restante, 0), coalesce(quantite, 10000)))
   where id = p_id and quantite is not null;
  return found;
end $$;
revoke all on function public.ajuster_offre_flash(uuid, integer) from public, anon;
grant execute on function public.ajuster_offre_flash(uuid, integer) to authenticated;

-- Alerte : le journal d'envoi accepte le type « flash ».
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.push_envois'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%lendemain%'
  loop execute format('alter table public.push_envois drop constraint %I', c.conname); end loop;
  alter table public.push_envois add constraint push_envois_type_check check (type in ('gain', 'rappel', 'lendemain', 'flash'));
end $$;

-- Réservé à service_role : abonnements des favoris du commerce de l'offre, jamais deux fois le même message.
create or replace function public.push_flash_a_envoyer(p_offre uuid, p_limite int default 200)
returns table (abo_id uuid, joueur_id uuid, endpoint text, p256dh text, auth text, ref text, detail text)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, a.joueur_id, a.endpoint, a.p256dh, a.auth, o.id::text || ':' || a.joueur_id::text,
         coalesce(nullif(p.nom_commercial, ''), nullif(p.nom, ''), 'Un commerce') || '|' || o.texte || '|' || md5(p.id)
    from offres_flash o
    join pros p on p.id = o.pro_id
    join joueurs_favoris f on f.pro_id = o.pro_id
    join push_abonnements a on a.joueur_id = f.joueur_id and a.actif
   where o.id = p_offre and o.statut = 'en_ligne' and o.prevenir_favoris and now() >= o.debut and now() < o.fin
     and not exists (select 1 from push_envois e where e.type = 'flash' and e.ref = o.id::text || ':' || a.joueur_id::text)
   limit greatest(1, least(p_limite, 500))
$$;
revoke all on function public.push_flash_a_envoyer(uuid, int) from public, anon, authenticated;
grant execute on function public.push_flash_a_envoyer(uuid, int) to service_role;

-- Déclenchement : après insertion d'une offre en ligne avec « prévenir les favoris ». Ne bloque jamais l'insertion.
create or replace function public._offres_flash_alerte()
returns trigger language plpgsql security definer set search_path = public, extensions, vault, pg_temp as $$
declare v_secret text;
begin
  if new.prevenir_favoris and new.statut = 'en_ligne' then
    begin
      select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'rappel_cron_secret' limit 1;
      if v_secret is not null then
        perform net.http_post(
          url := 'https://ywcqtupgoxfzkddqkztk.supabase.co/functions/v1/push-envoyer',
          headers := jsonb_build_object('Content-Type', 'application/json',
            'apikey', 'sb_publishable_yQcGyoh4UdlUCwA96RKSwg_3jMJVVb1', 'x-flowin-cron', v_secret),
          body := jsonb_build_object('mode', 'flash', 'offre', new.id));
      end if;
    exception when others then
      raise warning 'alerte offre flash non envoyee : %', sqlerrm;
    end;
  end if;
  return null;
end $$;
revoke all on function public._offres_flash_alerte() from public, anon, authenticated;
drop trigger if exists offres_flash_alerte on public.offres_flash;
create trigger offres_flash_alerte after insert on public.offres_flash
  for each row execute function public._offres_flash_alerte();

notify pgrst, 'reload schema';
commit;

-- ROLLBACK (colonnes et table conservées) :
-- drop trigger if exists offres_flash_alerte on public.offres_flash; drop function if exists public._offres_flash_alerte();
-- drop function if exists public.push_flash_a_envoyer(uuid, int), public.commerce_public(text), public.favoris_ajouter(uuid, text),
--   public.favoris_retirer(uuid, text), public.favoris_lister(uuid), public.favori_est(uuid, text),
--   public.prolonger_offre_flash(uuid, integer), public.ajuster_offre_flash(uuid, integer);
