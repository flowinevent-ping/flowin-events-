-- Cles VAPID du Web Push dans le coffre de la base (installe le 13/12/2026 par migration vapid_coffre).
-- La paire est generee UNE fois par la fonction edge vapid-init (refuse si deja posee) ; la cle privee ne sort jamais.
-- push-envoyer lit secrets VAPID_* sinon RPC vapid_cles() (service_role seulement). La cle publique est dans admin/lib/pushJoueur.ts.
create or replace function public.vapid_poser(p_pub text, p_priv text)
returns boolean language plpgsql security definer set search_path = public, vault, pg_temp as $$
begin
  if exists (select 1 from vault.secrets where name in ('vapid_public','vapid_private')) then return false; end if;
  if coalesce(p_pub,'') = '' or coalesce(p_priv,'') = '' then return false; end if;
  perform vault.create_secret(p_pub, 'vapid_public', 'Cle publique VAPID Web Push');
  perform vault.create_secret(p_priv, 'vapid_private', 'Cle privee VAPID Web Push');
  return true;
end $$;
revoke all on function public.vapid_poser(text, text) from public, anon, authenticated;
grant execute on function public.vapid_poser(text, text) to service_role;
create or replace function public.vapid_cles()
returns jsonb language sql stable security definer set search_path = public, vault, pg_temp as $$
  select jsonb_build_object(
    'pub',  (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public' limit 1),
    'priv', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private' limit 1));
$$;
revoke all on function public.vapid_cles() from public, anon, authenticated;
grant execute on function public.vapid_cles() to service_role;
