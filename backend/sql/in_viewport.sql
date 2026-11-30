-- Assets whose point falls inside the bounding box
-- (:min_lon, :min_lat, :max_lon, :max_lat) in SRID 4326.
-- && is the bounding-box overlap operator and uses the geometry GiST index.
SELECT
    id,
    external_id,
    name,
    asset_type,
    status,
    ST_AsGeoJSON(position) AS geojson,
    updated_at,
    deleted
FROM assets
WHERE NOT deleted
  AND position && ST_MakeEnvelope(:min_lon, :min_lat, :max_lon, :max_lat, 4326);
