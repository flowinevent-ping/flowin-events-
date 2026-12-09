-- 09/12/2026 · Invitation d'un pro EXISTANT (Nook, Bergerie, Utile, Giordano...) a creer son acces.
-- Romain : « conserver les comptes pro qui existaient deja » : le mot de passe cree par le pro doit se
-- rattacher a SA fiche (son historique Nuits du Sud, ses gagnants, ses factures), jamais creer une 2e fiche.
-- Le Super Admin genere un lien a usage unique (30 jours) ; le pro l'ouvre, choisit son mot de passe,
-- et la fiche existante recoit son identifiant de connexion (pros.auth_id).

create table if not exists public.pros_invitations (
  jeton      uuid primary key default gen_random_uuid(),
  pro_id     text not null references public.pros(id) on delete cascade,
  cree_le    timestamptz not null default now(),
  expire_le  timestamptz not null default now() + interval '30 days',
  utilise_le timestamptz
);
alter table public.pros_invitations enable row level security;
drop policy if exists pros_invitations_sa on public.pros_invitations;
create policy pros_invitations_sa on public.pros_invitations for all to authenticated
  using (public.est_super_admin()) with check (public.est_super_admin());

-- 1. Le Super Admin cree (ou reprend) le lien d'un pro. Refuse si la fiche a deja un acces.
create or replace function public.creer_invitation_pro(p_pro_id text)
returns uuid language plpgsql security definer set search_path = public as $$
declare j uuid;
begin
  if not public.est_super_admin() then raise exception 'acces refuse' using errcode = '42501'; end if;
  if exists (select 1 from pros where id = p_pro_id and auth_id is not null) then
    raise exception 'ce pro a deja son acces' using errcode = 'P0001';
  end if;
  select jeton into j from pros_invitations
   where pro_id = p_pro_id and utilise_le is null and expire_le > now() order by cree_le desc limit 1;
  if j is null then insert into pros_invitations (pro_id) values (p_pro_id) returning jeton into j; end if;
  return j;
end $$;

-- 2. Le lien ouvert (sans connexion) : de quoi preremplir l'ecran. Rien si le lien est faux, expire ou deja utilise.
create or replace function public.lire_invitation_pro(p_jeton uuid)
returns table (pro_id text, nom text, nom_commercial text, siret text, email text, contact text, tel text,
               adresse text, code_postal text, ville text, secteur text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nom, p.nom_commercial, p.siret, p.email, p.contact, p.tel, p.adresse, p.code_postal, p.ville, p.secteur
    from pros_invitations i join pros p on p.id = i.pro_id
   where i.jeton = p_jeton and i.utilise_le is null and i.expire_le > now() and p.auth_id is null;
$$;

-- 3. Rattachement : l'acces qui vient d'etre cree recoit la fiche. p_user_id sert quand l'adresse doit
--    encore etre confirmee (pas de session) : il n'est accepte que pour un acces cree il y a moins d'une heure
--    et sans fiche. Le jeton, secret et a usage unique, reste la preuve.
create or replace function public.reclamer_fiche_pro(p_jeton uuid, p_user_id uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid := coalesce(auth.uid(), p_user_id); v_pro text;
begin
  if u is null then raise exception 'acces manquant' using errcode = '42501'; end if;
  if auth.uid() is null and not exists (select 1 from auth.users where id = u and created_at > now() - interval '1 hour') then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
  if exists (select 1 from pros where auth_id = u) then raise exception 'cet acces a deja une fiche' using errcode = 'P0001'; end if;
  select i.pro_id into v_pro from pros_invitations i join pros p on p.id = i.pro_id
   where i.jeton = p_jeton and i.utilise_le is null and i.expire_le > now() and p.auth_id is null
   for update of i;
  if v_pro is null then raise exception 'lien invalide ou deja utilise' using errcode = 'P0001'; end if;
  update pros set auth_id = u, acces_active_at = coalesce(acces_active_at, now()) where id = v_pro;
  update pros_invitations set utilise_le = now() where jeton = p_jeton;
  return v_pro;
end $$;

revoke all on function public.creer_invitation_pro(text) from public, anon;
grant execute on function public.creer_invitation_pro(text) to authenticated;
grant execute on function public.lire_invitation_pro(uuid) to anon, authenticated;
grant execute on function public.reclamer_fiche_pro(uuid, uuid) to anon, authenticated;
