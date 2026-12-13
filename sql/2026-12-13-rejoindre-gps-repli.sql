-- 13/12/2026 · Rejoindre un super event : la station a TOUJOURS un point GPS, et la carte publique dit « Début le … ».
-- Additif et idempotent : aucune donnee supprimee, aucune table modifiee.
-- 1) rejoindre_super_event_direct (nouvelle version) : si la demande n'a ni lat ni lng, repli sur
--    (a) un autre event du pro qui a un point, sinon (b) une station du super event qui a un point ;
--    sinon erreur claire « position introuvable » (le pro place alors son point sur la carte).
-- 2) carte_commerces_publique_v3 : comme la v2 + colonne `debut` (premiere date des stations pas encore en cours).
create or replace function public.rejoindre_super_event_direct(p_pro text, p_se text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_id bigint; v_lat double precision; v_lng double precision; v_persona text;
begin
  if auth.uid() is null
     or not exists (select 1 from pros where id = p_pro and auth_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'erreur', 'acces refuse');
  end if;
  select id, lat, lng, coalesce(persona, 'commerce') into v_id, v_lat, v_lng, v_persona
    from demandes_rattachement_super_event
   where pro_id = p_pro and super_event_id = p_se and statut = 'en_attente'
   order by id desc limit 1;
  if v_id is null then
    return jsonb_build_object('ok', false, 'erreur', 'aucune demande en attente');
  end if;
  if v_persona = 'commerce' and (v_lat is null or v_lng is null) then
    select e.lat, e.lng into v_lat, v_lng from events e
     where e.pro_id = p_pro and e.lat is not null and e.lng is not null
     order by e.created_at desc nulls last limit 1;
    if v_lat is null then
      select e.lat, e.lng into v_lat, v_lng from events e
       where e.super_event_id = p_se and e.lat is not null and e.lng is not null
       order by e.created_at nulls last limit 1;
    end if;
    if v_lat is null then
      return jsonb_build_object('ok', false, 'erreur', 'position introuvable : placez votre point sur la carte');
    end if;
    update demandes_rattachement_super_event set lat = v_lat, lng = v_lng where id = v_id;
  end if;
  return public._approuver_demande_rattachement_sans_controle(v_id);
end $$;
revoke all on function public.rejoindre_super_event_direct(text, text) from public, anon;
grant execute on function public.rejoindre_super_event_direct(text, text) to authenticated;

create or replace function public.carte_commerces_publique_v3()
returns table(cle text, nom text, adresse text, lat double precision, lng double precision, logo text, type text,
              jeux text[], lien_jeu text, lot text, horaires text, en_cours boolean, debut date)
language sql stable security definer
set search_path to 'public'
as $$
  select v.cle, v.nom, v.adresse, v.lat, v.lng, v.logo, v.type, v.jeux, v.lien_jeu, v.lot, v.horaires, v.en_cours,
         (select min(e.date_d) from events e
           where coalesce(e.pro_id, e.id) is not null and md5(coalesce(e.pro_id, e.id)) = v.cle
             and e.status = 'upcoming' and e.date_d > current_date
             and e.lat is not null and e.lng is not null) as debut
    from public.carte_commerces_publique_v2() v;
$$;
grant execute on function public.carte_commerces_publique_v3() to anon, authenticated;
notify pgrst, 'reload schema';
-- Rollback : drop function public.carte_commerces_publique_v3(); (rejoindre_super_event_direct : reprendre sql/2026-12-13-rejoindre-sans-validation.sql)
