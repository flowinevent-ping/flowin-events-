-- 13/12/2026 · QR par défaut : exactement 2, jamais de doublon (additif, répétable).
-- Avant : qr_assurer_defauts ajoutait 3 QR (magasin, reseaux-instagram, tracking) en plus de ceux choisis par le pro.
-- Après : elle ne crée rien si l'animation a déjà au moins un QR ; sinon elle crée 2 QR (un digital, un « autre support »
-- avec lien de suivi). Plus aucun appel automatique à la simple consultation côté site ; la fonction reste pour le Super Admin.
-- Aucune suppression : les QR déjà créés sont conservés.
create or replace function public.qr_assurer_defauts(p_event_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.events e where e.id = p_event_id) then return; end if;
  if exists (select 1 from public.qr_stations q where q.event_id = p_event_id) then return; end if;
  insert into public.qr_stations (event_id, nom, source_qr, publie, support, type_qr) values
    (p_event_id, 'Réseaux sociaux', 'reseaux-instagram', true, 'Instagram', 'digital'),
    (p_event_id, 'Autre support',   'tracking',          true, 'Autre',     'physique')
  on conflict (event_id, source_qr) do nothing;
end;
$$;
grant execute on function public.qr_assurer_defauts(text) to anon, authenticated, service_role;
