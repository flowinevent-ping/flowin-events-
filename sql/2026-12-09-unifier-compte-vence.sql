-- 09/12/2026 · Romain : « il n'y a qu'un seul compte pour la ville de Vence : Service événementiel ».
-- Un seul compte organisateur (pro-vence) pour le super event Nuits du Sud 2026 ; il recoit tout ce qui
-- etait sur pro-nds-2026 (stations du festival, evenement principal, banques de questions, fiches archivees).
-- pro-nds-2026 ne garde que le gabarit « Master » et un test : range en compte technique (cache des listes).
-- APPLIQUE le 09/12/2026 (accord de Romain). Rollback en pied de fichier.
begin;
update pros set nom = 'Ville de Vence — Service événementiel', contact = 'Cécile', role_contact = 'Service événementiel',
  email = 'evenementiel@ville-vence.fr', secteur = 'Collectivité / Festival',
  notes = trim(coalesce(notes, '') || ' Ancien contact : Service Animation, animation@ville-vence.fr. Fusion du compte pro-nds-2026 le 09/12/2026.')
 where id = 'pro-vence';
update events set pro_id = 'pro-vence'
 where pro_id = 'pro-nds-2026' and (super_event_id = 'se-nds-2026' or id in ('ev-nds-2026','ev-nds-alafut','ev-nds-dekra','ev-nds-vip-coiffure'));
update banques set pro_id = 'pro-vence' where pro_id = 'pro-nds-2026';
update super_events set pro_id = 'pro-vence',
  pros = array(select p from unnest(pros) p where p not in ('pro-nds-bar','pro-nds-caisses','pro-nds-ecrans','pro-nds-tablette'))
 where id = 'se-nds-2026';
update pros set nom = 'Gabarit Super Event (technique)', secteur = 'station-festival'
 where id = 'pro-nds-2026';
commit;

-- Rollback :
-- begin;
-- update pros set nom='Ville de Vence', contact='Service Animation', role_contact='', email='animation@ville-vence.fr', secteur='Collectivité' where id='pro-vence';
-- update pros set nom='Nuits du Sud — Ville de Vence', secteur='Collectivité / Festival' where id='pro-nds-2026';
-- update events set pro_id='pro-nds-2026' where pro_id='pro-vence' and id <> 'ev-paques';
-- update banques set pro_id='pro-nds-2026' where id in ('bq-nds-2026-wfgqco','bq-nds-artistes','bq-nds-rse-mobilite');
-- update super_events set pros = pros || array['pro-nds-bar','pro-nds-caisses','pro-nds-ecrans','pro-nds-tablette'] where id='se-nds-2026';
-- commit;
