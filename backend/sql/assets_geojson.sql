-- Live map feed. Soft-deleted assets are omitted.
-- Geometry comes from the Point column via ST_AsGeoJSON.
SELECT COALESCE(
    json_build_object(
        'type', 'FeatureCollection',
        'features', json_agg(
            json_build_object(
                'type', 'Feature',
                'id', external_id,
                'geometry', CAST(ST_AsGeoJSON(position) AS json),
                'properties', json_build_object(
                    'name', name,
                    'asset_type', asset_type,
                    'status', status,
                    'elevation_m', elevation_m,
                    'surveyor', surveyor,
                    'surveyed_on', surveyed_on,
                    'condition_score', condition_score,
                    'condition_band', condition_band,
                    'updated_at', updated_at,
                    'deleted', deleted
                )
            )
            ORDER BY external_id
        )
    ),
    json_build_object('type', 'FeatureCollection', 'features', json_build_array())
) AS feature_collection
FROM assets
WHERE NOT deleted;
