-- Rows created, changed, or soft-deleted at or after :since.
-- Deleted rows stay in the result. The client uses updated_at and deleted.
SELECT
    'asset' AS entity,
    a.id,
    a.external_id,
    a.name,
    a.asset_type,
    ST_AsGeoJSON(a.position) AS geojson,
    a.status,
    a.elevation_m,
    a.surveyor,
    a.surveyed_on,
    a.condition_score,
    a.condition_band,
    NULL::jsonb AS attribute_json,
    NULL::text AS asset_external_id,
    a.updated_at,
    a.deleted
FROM assets a
WHERE a.updated_at >= :since

UNION ALL

SELECT
    'inspection' AS entity,
    i.id,
    i.external_id,
    NULL::text AS name,
    NULL::text AS asset_type,
    NULL::text AS geojson,
    NULL::text AS status,
    NULL::double precision AS elevation_m,
    i.surveyor,
    i.surveyed_on,
    i.condition_score,
    i.condition_band,
    i.attribute_json,
    a.external_id AS asset_external_id,
    i.updated_at,
    i.deleted
FROM inspections i
JOIN assets a ON a.id = i.asset_id
WHERE i.updated_at >= :since
ORDER BY updated_at, entity, id;
