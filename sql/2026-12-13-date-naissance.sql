-- =============================================================================
-- sql/2026-12-13-date-naissance.sql
-- Date de naissance du participant (3 sélecteurs jour / mois / année dans le jeu).
-- Additif et idempotent. L'ancienne tranche (age_tranche) reste remplie, calculée à partir de la date :
-- stats_pro_audience, crm_pro, joueurs_station continuent de lire age_tranche / tranche_age sans changement.
-- joueur_inscrire : nouvelle version rétro-compatible (accepte `date_naissance` AAAA-MM-JJ ; sans elle, comme avant).
-- =============================================================================
alter table public.joueurs add column if not exists date_naissance date;

create or replace function public.tranche_age_depuis(p_date date)
returns text language sql immutable set search_path = public as $$
  select case
    when p_date is null or p_date > current_date or p_date < date '1900-01-01' then null
    else case
      when extract(year from age(current_date, p_date)) < 18 then 'Moins de 18'
      when extract(year from age(current_date, p_date)) < 25 then '18–24'
      when extract(year from age(current_date, p_date)) < 35 then '25–34'
      when extract(year from age(current_date, p_date)) < 45 then '35–44'
      when extract(year from age(current_date, p_date)) < 55 then '45–54'
      when extract(year from age(current_date, p_date)) < 65 then '55–64'
      else '65 et +' end
  end $$;

create or replace function public.joueur_inscrire(p_joueur jsonb)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v jsonb := case when jsonb_typeof(p_joueur) = 'object' then p_joueur else '{}'::jsonb end;
  v_email text := nullif(lower(btrim(coalesce(v->>'email', ''))), '');
  v_ext text := left(nullif(btrim(coalesce(v->>'external_id', '')), ''), 80);
  v_events text[];
  v_tags text[];
  v_ticket text := left(nullif(btrim(coalesce(v->>'ticket_code', '')), ''), 40);
  v_id uuid;
  v_optin boolean := coalesce(v->'optin' = 'true'::jsonb, false);
  v_ddn date := case when coalesce(v->>'date_naissance', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                      and (v->>'date_naissance')::date between date '1900-01-01' and current_date
                     then (v->>'date_naissance')::date end;
  v_tranche text;
begin
  v_tranche := coalesce(public.tranche_age_depuis(v_ddn), left(nullif(btrim(coalesce(v->>'age_tranche', '')), ''), 20));
  if v_email is not null and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return jsonb_build_object('ok', false, 'raison', 'email'); end if;
  if v_email is null and nullif(btrim(coalesce(v->>'tel', '')), '') is null and nullif(btrim(coalesce(v->>'prenom', '')), '') is null then
    return jsonb_build_object('ok', false, 'raison', 'vide'); end if;
  v_events := array(select left(x, 80) from jsonb_array_elements_text(
      case when jsonb_typeof(v->'events') = 'array' then v->'events' else '[]'::jsonb end) x
      where btrim(x) <> '' limit 20);
  v_tags := array(select left(x, 60) from jsonb_array_elements_text(
      case when jsonb_typeof(v->'tags') = 'array' then v->'tags' else '[]'::jsonb end) x
      where btrim(x) <> '' limit 10);
  if v_email is not null then select j.id into v_id from joueurs j where j.email_lower = v_email limit 1; end if;
  if v_id is null and v_ext is not null then select j.id into v_id from joueurs j where j.external_id = v_ext limit 1; end if;
  if v_id is not null then
    update joueurs
       set events = (select coalesce(array_agg(distinct e), '{}') from unnest(coalesce(events, '{}') || v_events) as e where e is not null and e <> ''),
           last_seen = current_date,
           ticket_code = coalesce(v_ticket, ticket_code),
           date_naissance = coalesce(date_naissance, v_ddn),
           age_tranche = coalesce(nullif(age_tranche, ''), v_tranche)
     where id = v_id;
    return jsonb_build_object('ok', true, 'id', v_id, 'nouveau', false);
  end if;
  begin
    insert into joueurs (external_id, email, prenom, nom, tel, ville, code_postal, genre, age_tranche, date_naissance, decouverte,
                         enseigne, secteur, client_type, lot_gagne, score_moy, optin, optin_date, optin_version,
                         first_seen, last_seen, events, ticket_code, source, tags)
    values (v_ext, v_email,
            left(nullif(btrim(coalesce(v->>'prenom', '')), ''), 80),
            left(nullif(btrim(coalesce(v->>'nom', '')), ''), 80),
            left(nullif(btrim(coalesce(v->>'tel', '')), ''), 30),
            left(nullif(btrim(coalesce(v->>'ville', '')), ''), 80),
            left(nullif(btrim(coalesce(v->>'code_postal', '')), ''), 10),
            case when v->>'genre' in ('Homme', 'Femme', 'H', 'F') then v->>'genre' end,
            v_tranche, v_ddn,
            left(nullif(btrim(coalesce(v->>'decouverte', '')), ''), 120),
            coalesce(left(nullif(btrim(coalesce(v->>'enseigne', '')), ''), 120), ''),
            left(nullif(btrim(coalesce(v->>'secteur', '')), ''), 120),
            case when v->>'client_type' in ('btoc', 'btob') then v->>'client_type' else 'btoc' end,
            coalesce(left(nullif(btrim(coalesce(v->>'lot_gagne', '')), ''), 120), ''),
            case when coalesce(v->>'score_moy', '') ~ '^[0-9]{1,3}(\.[0-9]+)?$' then least((v->>'score_moy')::numeric, 100) else 0 end,
            v_optin,
            case when coalesce(v->>'optin_date', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (v->>'optin_date')::date end,
            left(nullif(btrim(coalesce(v->>'optin_version', '')), ''), 40),
            current_date, current_date, v_events, coalesce(v_ticket, ''),
            left(nullif(btrim(coalesce(v->>'source', '')), ''), 60), v_tags)
    returning id into v_id;
  exception when unique_violation then
    select j.id into v_id from joueurs j where (v_email is not null and j.email_lower = v_email) or (v_ext is not null and j.external_id = v_ext) limit 1;
    if v_id is null then return jsonb_build_object('ok', false, 'raison', 'doublon'); end if;
    return jsonb_build_object('ok', true, 'id', v_id, 'nouveau', false);
  end;
  return jsonb_build_object('ok', true, 'id', v_id, 'nouveau', true);
end $function$;
