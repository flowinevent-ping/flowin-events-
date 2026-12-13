-- 13/12/2026 : LECTURE SEULE. Liste les animations en ligne ou a venir sans position (absentes de la carte). Ne modifie rien.
SELECT e.id, e.nom, e.pro_id, e.status, e.adresse, e.date_d, e.date_f
FROM events e
WHERE e.status IN ('live','upcoming') AND (e.lat IS NULL OR e.lng IS NULL)
ORDER BY e.date_d NULLS LAST;
-- Nombre seul :
-- SELECT count(*) FROM events WHERE status IN ('live','upcoming') AND (lat IS NULL OR lng IS NULL);
