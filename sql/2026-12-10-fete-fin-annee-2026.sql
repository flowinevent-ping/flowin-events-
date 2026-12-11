-- 10/12/2026 · Romain (conversation Super Admin) : Flowin Event a son propre compte pro et organise le super event
-- « Fête de fin d'année 2026 ». Chaque commerce qui le rejoint devient une station. Dates provisoires :
-- Romain les corrige à la main dans le dashboard. Aucun prix (frais_pro nul : grille mise de côté).
-- Tirage lot par lot parmi les joueurs du commerce qui l'offre (tirage_global = false), à confirmer par Romain.
-- APPLIQUÉ le 10/12/2026 sur go de Romain. Rollback en bas.

insert into public.pros (id, nom, statut, ville)
values ('pro-flowin-event', 'Flowin Event', 'valide', 'Vence')
on conflict (id) do nothing;

insert into public.super_events (id, nom, description, pro_id, status, date_d, date_f, module, tirage_global, frais_pro, fuseau, pros, events, theme)
values ('se-fin-annee-2026', 'Fête de fin d''année 2026',
        'Jeu gratuit dans les commerces participants. Lots offerts par les commerces, tirage au sort par Flowin Event.',
        'pro-flowin-event', 'upcoming', date '2026-12-14', date '2026-12-31', 'tombola', false, null, 'Europe/Paris',
        '{}'::text[], '{}'::text[], '{"accent":"#C2410C","hero_bg":"#1B3A5C"}'::jsonb)
on conflict (id) do nothing;

-- ROLLBACK (jamais exécuté automatiquement)
-- delete from public.super_events where id = 'se-fin-annee-2026';
-- delete from public.pros where id = 'pro-flowin-event';
