-- =============================================================================
-- VIDÉOTHÈQUE (09/12/2026) : vidéos retirées par Romain depuis /dashboard/videotheque
-- Une ligne = une vidéo mise à la corbeille (chemin public, ex. /videos/v10/a-pb.mp4).
-- Lecture et écriture : Super Admin seulement. Le fichier reste en ligne tant qu'il n'est pas
-- supprimé du dépôt ; la corbeille sert de liste de suppression.
-- Idempotent. Rollback en pied de fichier.
-- =============================================================================
create table if not exists public.videos_retirees (
  chemin     text primary key,
  retire_le  timestamptz not null default now()
);
alter table public.videos_retirees enable row level security;
revoke all on public.videos_retirees from anon;

drop policy if exists videos_retirees_sa on public.videos_retirees;
create policy videos_retirees_sa on public.videos_retirees
  for all to authenticated
  using (coalesce(public.est_super_admin(), false))
  with check (coalesce(public.est_super_admin(), false));

grant select, insert, delete on public.videos_retirees to authenticated;
notify pgrst, 'reload schema';

-- Rollback :
-- drop table if exists public.videos_retirees;
