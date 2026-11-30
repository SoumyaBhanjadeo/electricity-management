-- Sample points around Bhubaneswar so the spatial plans have rows to scan.
-- Safe to run twice: inserts do nothing on conflict, and the soft-delete
-- update only runs while the row is still active.
INSERT INTO assets (
    external_id, name, asset_type, position, elevation_m, status,
    surveyor, surveyed_on, condition_score, condition_band, updated_at, deleted
)
SELECT
    'SEED-' || i,
    'Seed asset ' || i,
    (ARRAY['pole', 'transformer', 'valve', 'manhole'])[1 + (i % 4)],
    ST_SetSRID(ST_MakePoint(
        85.75 + ((i % 200) * 0.001),
        20.22 + ((i / 200) * 0.001)
    ), 4326),
    40 + (i % 15),
    'active',
    'seed',
    DATE '2026-09-01',
    5 + (i % 5),
    'FAIR',
    TIMESTAMPTZ '2026-09-01 00:00:00+00' + ((i % 40) || ' hours')::interval,
    false
FROM generate_series(1, 8000) AS i
ON CONFLICT (external_id) DO NOTHING;

INSERT INTO inspections (
    external_id, asset_id, surveyed_on, surveyor,
    condition_score, condition_band, attribute_json, updated_at, deleted
)
SELECT
    'SEED-VISIT-' || a.external_id,
    a.id,
    DATE '2026-09-01',
    'seed',
    a.condition_score,
    a.condition_band,
    jsonb_build_object('source', 'seed'),
    a.updated_at,
    false
FROM assets a
WHERE a.external_id LIKE 'SEED-%'
ON CONFLICT (external_id) DO NOTHING;

UPDATE assets
SET deleted = true,
    updated_at = TIMESTAMPTZ '2026-11-01 00:00:00+00'
WHERE external_id IN ('SEED-1', 'SEED-2')
  AND NOT deleted;

ANALYZE assets;
ANALYZE inspections;
