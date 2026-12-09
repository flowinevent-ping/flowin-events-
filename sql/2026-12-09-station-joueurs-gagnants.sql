-- 09/12/2026 · Romain : « retrouver à travers chaque station jeu les joueurs qui ont joué et la liste des gagnants ».
-- Deux lectures par station (event), autorisees au Super Admin, au pro de la station et a l'organisateur du
-- super event. Nom, e-mail, telephone : visibles seulement avec le consentement du joueur (sauf Super Admin),
-- comme crm_pro. Gagnants d'une station = tirages de la station OU des lots de son pro (partenaire).
create or replace function public._peut_voir_station(p_event_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.est_super_admin(), false) or exists (
    select 1 from events e
      left join super_events s on s.id = e.super_event_id
      join pros p on p.id = e.pro_id or p.id = s.pro_id
     where e.id = p_event_id and p.auth_id = auth.uid() and auth.uid() is not null)
$$;

create or replace function public.joueurs_station(p_event_id text)
returns table (prenom text, nom text, email text, tel text, genre text, tranche_age text, ville text,
               optin boolean, nb_parties bigint, premiere date, derniere date)
language plpgsql stable security definer set search_path = public as $$
declare v_sa boolean := coalesce(public.est_super_admin(), false);
begin
  if not public._peut_voir_station(p_event_id) then raise exception 'acces refuse' using errcode = '42501'; end if;
  return query
  select j.prenom,
         case when v_sa or j.optin is true then j.nom when nullif(btrim(j.nom), '') is null then null else upper(left(btrim(j.nom), 1)) || '.' end,
         case when v_sa or j.optin is true then j.email end,
         case when v_sa or j.optin is true then j.tel end,
         coalesce(nullif(j.genre, ''), nullif(j.sexe, '')), coalesce(nullif(j.tranche_age, ''), nullif(j.age_tranche, '')),
         j.ville, coalesce(j.optin, false), count(*), min(coalesce(pa.played_date, pa.created_at::date)), max(coalesce(pa.played_date, pa.created_at::date))
    from participations pa join joueurs j on j.id = pa.joueur_id
   where pa.event_id = p_event_id
   group by j.id
   order by max(coalesce(pa.played_date, pa.created_at::date)) desc nulls last;
end $$;

create or replace function public.gagnants_station(p_event_id text)
returns table (lot_nom text, prenom text, nom text, email text, tel text, statut text, ticket_code text, gagne_le date)
language plpgsql stable security definer set search_path = public as $$
declare v_sa boolean := coalesce(public.est_super_admin(), false);
begin
  if not public._peut_voir_station(p_event_id) then raise exception 'acces refuse' using errcode = '42501'; end if;
  return query
  select t.lot_nom, j.prenom,
         case when v_sa or j.optin is true then j.nom when nullif(btrim(j.nom), '') is null then null else upper(left(btrim(j.nom), 1)) || '.' end,
         case when v_sa or j.optin is true then j.email end,
         case when v_sa or j.optin is true then j.tel end,
         t.statut, t.ticket_code, t.created_at::date
    from tirages t left join joueurs j on j.id = t.joueur_id
   where t.statut <> 'annule'
     and (t.event_id = p_event_id
          or t.partenaire_id = (select p.partenaire_id from events e join pros p on p.id = e.pro_id where e.id = p_event_id and e.super_event_id = t.super_event_id))
   order by t.created_at desc;
end $$;

revoke all on function public._peut_voir_station(text) from public, anon;
revoke all on function public.joueurs_station(text) from public, anon;
revoke all on function public.gagnants_station(text) from public, anon;
grant execute on function public._peut_voir_station(text) to authenticated;
grant execute on function public.joueurs_station(text) to authenticated;
grant execute on function public.gagnants_station(text) to authenticated;

-- Charvolin : sponsor du festival, pas station de jeu (Romain, 09/12).
update partenaires set offre = 'sponsor' where id = 'pt-charvolin' and offre is null;
