-- =============================================================================
-- sql/2026-12-13-moi-participations.sql
-- Profil /moi : tickets en jeu des animations (hors super event, déjà comptés par se_tickets).
-- Additif et idempotent. Un gain immédiat n'est jamais un ticket de tirage : seule une animation à tirage
-- (gain_ticket vrai, ou sans gain immédiat) compte, et seulement tant que le ticket n'a pas donné un lot (tirages).
-- =============================================================================
create or replace function public.moi_participations(p_joueur_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'event_id', p.event_id,
      'jeu', e.nom,
      'ticket_code', p.ticket_code,
      'tickets', greatest(coalesce(p.tickets, 0), 1),
      'created_at', p.created_at,
      'tirage', nullif(coalesce(e.cfg->>'tirageDate', e.cfg->'tirage'->>'date', e.cfg->>'drawDate'), ''),
      'en_jeu', (coalesce(e.gain_ticket, false) or coalesce(nullif(btrim(e.gain_immediat), ''), '') = '')
                and not exists (select 1 from tirages t where t.joueur_id = p.joueur_id and t.ticket_code = p.ticket_code)
    ) order by p.created_at desc), '[]'::jsonb)
  from participations p
  left join events e on e.id = p.event_id
  where p_joueur_id is not null and p.joueur_id = p_joueur_id and p.completed is not false and e.super_event_id is null
$$;
grant execute on function public.moi_participations(uuid) to anon, authenticated;
