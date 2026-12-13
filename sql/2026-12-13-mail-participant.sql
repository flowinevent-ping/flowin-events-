-- =============================================================================
-- sql/2026-12-13-mail-participant.sql
-- E-mail de gain / de ticket au participant (fonction edge mail-participant).
-- Additif et idempotent. Marqueur « déjà envoyé » : une ligne par ticket ou par lot.
--   cle = 'ticket:<ticket_code>'  (ticket de tirage)  |  'lot:<retrait_token>'  (gain à retirer)
-- Table fermée au public : seule la fonction serveur (clé service) la lit et l'écrit.
-- =============================================================================
create table if not exists public.mails_participant (
  cle        text primary key,
  joueur_id  uuid,
  genre      text not null default 'ticket',
  envoye_le  timestamptz not null default now()
);
alter table public.mails_participant enable row level security;
revoke all on public.mails_participant from anon, authenticated;
create index if not exists mails_participant_joueur_idx on public.mails_participant (joueur_id);
