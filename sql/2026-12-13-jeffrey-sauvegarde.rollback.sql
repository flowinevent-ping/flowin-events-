-- Retour arrière de 2026-12-13-jeffrey-sauvegarde.sql : retire les fonctions ajoutées. Aucune donnée touchée.
drop function if exists public.jeffrey_piece_cle(text, text);
drop function if exists public.jeffrey_comptes_cle(text, timestamptz, integer);
drop function if exists public.jeffrey_sauvegarde_cle(text, timestamptz, integer);
drop function if exists public._jeffrey_page(jsonb, integer);
drop function if exists public._jeffrey_comptes();
drop function if exists public._jeffrey_sauvegarde();
