-- 09/12/2026 · Romain : l'organisateur d'un super event (Ville de Vence, Nuits du Sud 2026) doit retrouver TOUS les
-- participants de son super event, y compris ceux qui ont joue aux stations des pros rattaches.
-- Changement unique : les evenements pris en compte = ceux du pro OU ceux des super events qu'il organise
-- (super_events.pro_id), et les tirages de ces super events. Le masquage reste celui de crm_pro
-- (nom, e-mail, telephone visibles seulement avec consentement, sauf Super Admin).
-- APPLIQUE le 09/12/2026. Rollback : remettre les deux conditions « e.pro_id = p_pro » et le filtre tirages d'origine.
create or replace function public._crm_pro_interne(p_pro text)
 returns table(joueur_id uuid, prenom text, nom text, email text, tel text, code_postal text, ville text, genre text, tranche_age text, optin boolean, source text, origines text[], operations jsonb, nb_parties bigint, nb_tickets bigint, nb_gains bigint, lots text[], premiere date, derniere date)
 language sql stable security definer set search_path to 'public'
as $function$
  with orga as (select s.id from super_events s where s.pro_id = p_pro),
  ev as (
    select e.id, e.super_event_id,
           case when e.super_event_id is not null then 'se:' || e.super_event_id else 'ev:' || e.id end as cle,
           coalesce(se.nom, nullif(btrim(e.nom), ''), e.id) as op_nom
      from events e left join super_events se on se.id = e.super_event_id
     where (e.pro_id = p_pro or e.super_event_id in (select id from orga))
       and e.super_event_id is distinct from 'se-master-superevent'
  ),
  pa as (
    select p.joueur_id, ev.cle, ev.op_nom, coalesce(p.tickets, 0) as tickets,
           coalesce(p.played_date, p.created_at::date) as jour, nullif(btrim(p.source_qr), '') as source_qr
      from participations p join ev on ev.id = p.event_id where p.joueur_id is not null
  ),
  gt as (
    select t.joueur_id, t.lot_nom, t.created_at::date as jour,
           coalesce('se:' || t.super_event_id, 'ev:' || t.event_id) as cle,
           coalesce(se.nom, nullif(btrim(e.nom), ''), t.super_event_id, t.event_id) as op_nom
      from tirages t left join super_events se on se.id = t.super_event_id left join events e on e.id = t.event_id
     where t.joueur_id is not null and t.statut <> 'annule'
       and (t.event_id in (select id from ev) or t.partenaire_id = (select partenaire_id from pros where id = p_pro)
            or t.super_event_id in (select id from orga))
  ),
  cc as (select c.joueur_id, array_agg(distinct c.source) as sources, min(c.created_at)::date as jour, bool_or(c.optin) as optin
           from clients_commerce c where c.pro_id = p_pro group by c.joueur_id),
  base as (select joueur_id from pa union select joueur_id from gt union select joueur_id from cc),
  ops as (
    select joueur_id, jsonb_agg(jsonb_build_object('cle', cle, 'nom', op_nom, 'parties', n, 'derniere', d) order by d desc nulls last) as operations
      from (select joueur_id, cle, max(op_nom) as op_nom, sum(n) as n, max(d) as d
              from (select joueur_id, cle, op_nom, count(*) as n, max(jour) as d from pa group by joueur_id, cle, op_nom
                    union all
                    select joueur_id, cle, op_nom, 0, max(jour) from gt group by joueur_id, cle, op_nom) u
             group by joueur_id, cle) x
     group by joueur_id
  ),
  gains as (select joueur_id, count(*) as n, array_agg(distinct lot_nom) filter (where lot_nom is not null) as lots from gt group by joueur_id),
  agg as (
    select joueur_id, count(*) as nb_parties, sum(tickets) as nb_tickets, min(jour) as premiere, max(jour) as derniere,
           array_remove(array_agg(distinct source_qr), null) as origines_qr
      from pa group by joueur_id
  )
  select b.joueur_id, j.prenom, j.nom, j.email, j.tel, j.code_postal, j.ville,
         coalesce(nullif(j.genre, ''), nullif(j.sexe, '')),
         coalesce(nullif(j.tranche_age, ''), nullif(j.age_tranche, '')),
         (coalesce(j.optin, false) or coalesce(c.optin, false)), j.source,
         coalesce((select array_agg(distinct x) from unnest(array_remove(coalesce(a.origines_qr, '{}') || array[nullif(btrim(j.source), '')] || coalesce(c.sources, '{}'), null)) x), '{}'),
         o.operations, coalesce(a.nb_parties, 0), coalesce(a.nb_tickets, 0), coalesce(g.n, 0), coalesce(g.lots, '{}'),
         coalesce(a.premiere, c.jour), coalesce(a.derniere, c.jour)
    from base b
    left join joueurs j on j.id = b.joueur_id
    left join agg a on a.joueur_id = b.joueur_id
    left join ops o on o.joueur_id = b.joueur_id
    left join gains g on g.joueur_id = b.joueur_id
    left join cc c on c.joueur_id = b.joueur_id
   order by coalesce(a.derniere, c.jour) desc nulls last
$function$;
