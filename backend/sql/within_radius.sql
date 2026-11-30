-- Assets within :radius_m metres of the point (:lon, :lat).
-- Distance is geodesic: ST_DWithin compares geography, so the unit is metres.
-- The GiST index on (position::geography) supports this filter.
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
  AND ST_DWithin(
        position::geography,
        CAST(ST_SetSRID(ST_MakePoint(:lon, :lat), 4326) AS geography),
        :radius_m
      );
