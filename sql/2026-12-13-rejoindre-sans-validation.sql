-- 13/12/2026 · Romain : un pro rejoint un super event SANS demander l'autorisation de Flowin (version pilote).
-- Il valide sa propre demande : la station, le jeu du super event, ses lots et son point sur la carte sont créés
-- tout de suite par le même code que l'approbation par le Super Admin (_approuver_demande_rattachement_sans_controle).
-- Garde-fous : le pro doit être connecté et propriétaire de la fiche ; seule sa demande « en_attente » la plus récente
-- pour ce super event est traitée ; le super event doit exister. Rien d'autre n'est ouvert (l'approbation générale
-- reste réservée au Super Admin).
create or replace function public.rejoindre_super_event_direct(p_pro text, p_se text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_id bigint;
begin
  if auth.uid() is null
     or not exists (select 1 from pros where id = p_pro and auth_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'erreur', 'acces refuse');
  end if;
  select id into v_id from demandes_rattachement_super_event
   where pro_id = p_pro and super_event_id = p_se and statut = 'en_attente'
   order by id desc limit 1;
  if v_id is null then
    return jsonb_build_object('ok', false, 'erreur', 'aucune demande en attente');
  end if;
  return public._approuver_demande_rattachement_sans_controle(v_id);
end $$;
revoke all on function public.rejoindre_super_event_direct(text, text) from public, anon;
grant execute on function public.rejoindre_super_event_direct(text, text) to authenticated;
notify pgrst, 'reload schema';
-- Rollback : drop function public.rejoindre_super_event_direct(text, text);
