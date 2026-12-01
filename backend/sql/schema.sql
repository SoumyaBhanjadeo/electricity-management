-- PostGIS store for assets and inspections.
-- Apply in the same database as DATABASE_URL, after CREATE EXTENSION postgis:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/schema.sql
--
-- Position is geometry(Point, 4326). Coordinates live only in that column.
-- Every row has updated_at and a soft-delete flag (deleted). Clients use
-- updated_at to ask what changed, and deleted rows stay in the table so a
-- delta feed can still report them.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.updated_at IS NULL THEN
            NEW.updated_at := now();
        END IF;
        RETURN NEW;
    END IF;
    -- A writer that already set a new timestamp keeps it.
    -- Any other update stamps the row so delta clients see the change.
    IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
        NEW.updated_at := now();
    END IF;
    RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS assets (
    id            bigserial PRIMARY KEY,
    external_id   text NOT NULL UNIQUE,
    name          text NOT NULL,
    asset_type    text NOT NULL,
    position      geometry(Point, 4326) NOT NULL,
    elevation_m   double precision,
    status        text NOT NULL,
    surveyor      text,
    surveyed_on   date,
    condition_score integer,
    condition_band  text,
    updated_at    timestamptz NOT NULL DEFAULT now(),
    deleted       boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS inspections (
    id              bigserial PRIMARY KEY,
    external_id     text NOT NULL UNIQUE,
    asset_id        bigint NOT NULL REFERENCES assets(id),
    surveyed_on     date NOT NULL,
    surveyor        text NOT NULL,
    condition_score integer NOT NULL,
    condition_band  text NOT NULL,
    attribute_json  jsonb,
    updated_at      timestamptz NOT NULL DEFAULT now(),
    deleted         boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS assets_position_gist
    ON assets USING GIST (position)
    WHERE NOT deleted;

-- ST_DWithin on geography uses this expression index, not a numeric pair.
CREATE INDEX IF NOT EXISTS assets_position_geog_gist
    ON assets USING GIST ((position::geography))
    WHERE NOT deleted;

CREATE INDEX IF NOT EXISTS assets_updated_at_idx ON assets (updated_at);
CREATE INDEX IF NOT EXISTS inspections_asset_idx ON inspections (asset_id);
CREATE INDEX IF NOT EXISTS inspections_updated_at_idx ON inspections (updated_at);

DROP TRIGGER IF EXISTS assets_touch_updated_at ON assets;
CREATE TRIGGER assets_touch_updated_at
    BEFORE INSERT OR UPDATE ON assets
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS inspections_touch_updated_at ON inspections;
CREATE TRIGGER inspections_touch_updated_at
    BEFORE INSERT OR UPDATE ON inspections
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
