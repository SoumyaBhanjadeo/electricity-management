export const MIGRATION_V1 = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY,
  server_id INTEGER,
  external_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  longitude REAL NOT NULL,
  latitude REAL NOT NULL,
  elevation_m REAL,
  status TEXT,
  surveyor TEXT,
  surveyed_on TEXT,
  condition_score INTEGER,
  condition_band TEXT,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS assets_viewport_idx
  ON assets (latitude, longitude)
  WHERE deleted = 0;

CREATE TABLE IF NOT EXISTS inspections (
  id INTEGER PRIMARY KEY,
  server_id INTEGER,
  external_id TEXT NOT NULL UNIQUE,
  asset_external_id TEXT NOT NULL,
  surveyed_on TEXT,
  surveyor TEXT,
  condition_score INTEGER,
  condition_band TEXT,
  attribute_json TEXT,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS inspections_asset_idx ON inspections (asset_external_id);

CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS outbox_due_idx ON outbox (status, next_attempt_at);
`;

export const MIGRATION_V2 = `
ALTER TABLE outbox ADD COLUMN updated_at TEXT;
UPDATE outbox SET updated_at = created_at WHERE updated_at IS NULL;
`;

export const MIGRATIONS = [
  { version: 1, sql: MIGRATION_V1 },
  { version: 2, sql: MIGRATION_V2 },
];
