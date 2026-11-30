-- The 10 nearest assets to (:lon, :lat).
-- ORDER BY position <-> point with LIMIT uses the GiST index as a KNN search.
SELECT
    id,
    external_id,
    name,
    asset_type,
    status,
    ST_AsGeoJSON(position) AS geojson,
    ST_Distance(
        position::geography,
        CAST(ST_SetSRID(ST_MakePoint(:lon, :lat), 4326) AS geography)
    ) AS distance_m,
    updated_at,
    deleted
FROM assets
WHERE NOT deleted
ORDER BY position <-> ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)
LIMIT 10;
