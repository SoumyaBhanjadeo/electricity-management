import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './migrations';

let databasePromise = null;

export const SURVEY_VIEWPORT = {
  west: 85.7,
  south: 20.2,
  east: 86.0,
  north: 20.4,
};

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = open().catch((err) => {
      databasePromise = null;
      throw err;
    });
  }
  return databasePromise;
}

async function open() {
  const db = await SQLite.openDatabaseAsync('electricity.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const versionRow = await db.getFirstAsync('PRAGMA user_version');
  let version = Number(versionRow?.user_version || 0);
  for (const migration of MIGRATIONS) {
    if (version >= migration.version) {
      continue;
    }
    if (migration.version === 2) {
      const columns = await db.getAllAsync('PRAGMA table_info(outbox)');
      const hasUpdatedAt = columns.some((column) => column.name === 'updated_at');
      if (!hasUpdatedAt) {
        await db.execAsync(migration.sql);
      }
    } else {
      await db.execAsync(migration.sql);
    }
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    version = migration.version;
  }
  return db;
}

function flag(value) {
  return value === true || value === 1 || value === '1' || value === 't' || value === 'true' ? 1 : 0;
}

export async function upsertAsset(db, asset) {
  await db.runAsync(
    `INSERT INTO assets (
      server_id, external_id, name, asset_type, longitude, latitude, elevation_m,
      status, surveyor, surveyed_on, condition_score, condition_band, updated_at, deleted
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(external_id) DO UPDATE SET
      server_id = excluded.server_id,
      name = excluded.name,
      asset_type = excluded.asset_type,
      longitude = excluded.longitude,
      latitude = excluded.latitude,
      elevation_m = excluded.elevation_m,
      status = excluded.status,
      surveyor = excluded.surveyor,
      surveyed_on = excluded.surveyed_on,
      condition_score = excluded.condition_score,
      condition_band = excluded.condition_band,
      updated_at = excluded.updated_at,
      deleted = excluded.deleted`,
    asset.server_id ?? null,
    asset.external_id,
    asset.name,
    asset.asset_type,
    asset.longitude,
    asset.latitude,
    asset.elevation_m ?? null,
    asset.status ?? null,
    asset.surveyor ?? null,
    asset.surveyed_on ?? null,
    asset.condition_score ?? null,
    asset.condition_band ?? null,
    asset.updated_at,
    flag(asset.deleted),
  );
}

function jsonText(value) {
  if (value == null || value === '') {
    return null;
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export async function updateLocalAsset(db, asset) {
  await db.runAsync(
    `UPDATE assets SET
      name = ?, asset_type = ?, longitude = ?, latitude = ?, elevation_m = ?,
      status = ?, surveyor = ?, surveyed_on = ?, condition_score = ?, updated_at = ?
     WHERE external_id = ?`,
    asset.name,
    asset.asset_type,
    asset.longitude,
    asset.latitude,
    asset.elevation_m ?? null,
    asset.status ?? null,
    asset.surveyor ?? null,
    asset.surveyed_on ?? null,
    asset.condition_score ?? null,
    asset.updated_at,
    asset.external_id,
  );
}

export async function upsertInspection(db, visit) {
  await db.runAsync(
    `INSERT INTO inspections (
      server_id, external_id, asset_external_id, surveyed_on, surveyor,
      condition_score, condition_band, attribute_json, updated_at, deleted
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(external_id) DO UPDATE SET
      server_id = excluded.server_id,
      asset_external_id = excluded.asset_external_id,
      surveyed_on = excluded.surveyed_on,
      surveyor = excluded.surveyor,
      condition_score = excluded.condition_score,
      condition_band = excluded.condition_band,
      attribute_json = excluded.attribute_json,
      updated_at = excluded.updated_at,
      deleted = excluded.deleted`,
    visit.server_id ?? null,
    visit.external_id,
    visit.asset_external_id,
    visit.surveyed_on ?? null,
    visit.surveyor ?? null,
    visit.condition_score ?? null,
    visit.condition_band ?? null,
    jsonText(visit.attribute_json),
    visit.updated_at,
    flag(visit.deleted),
  );
}

export async function listAssets(search = '') {
  const db = await getDatabase();
  const query = search.trim();
  return db.getAllAsync(
    `SELECT external_id AS asset_id, name, asset_type, status, latitude, longitude,
            condition_score, condition_band, surveyor, surveyed_on, elevation_m
     FROM assets
     WHERE deleted = 0 AND (? = '' OR name LIKE '%' || ? || '%' COLLATE NOCASE)
     ORDER BY name
     LIMIT 100`,
    query,
    query,
  );
}

export async function assetsInViewport(bounds) {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT external_id AS asset_id, name, asset_type, latitude, longitude
     FROM assets INDEXED BY assets_viewport_idx
     WHERE deleted = 0
       AND latitude >= ? AND latitude <= ?
       AND longitude >= ? AND longitude <= ?
     ORDER BY name
     LIMIT 200`,
    bounds.south,
    bounds.north,
    bounds.west,
    bounds.east,
  );
}

export async function getAsset(assetId) {
  const db = await getDatabase();
  return db.getFirstAsync(
    `SELECT external_id AS asset_id, name, asset_type, status, latitude, longitude,
            elevation_m, condition_score, condition_band, surveyor, surveyed_on
     FROM assets
     WHERE external_id = ? AND deleted = 0`,
    assetId,
  );
}

export async function listLocalInspections(assetId) {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT id, external_id, surveyed_on, surveyor, condition_score, condition_band
     FROM inspections
     WHERE asset_external_id = ? AND deleted = 0
     ORDER BY surveyed_on DESC`,
    assetId,
  );
}

export async function readMeta(key) {
  const db = await getDatabase();
  const row = await db.getFirstAsync('SELECT value FROM meta WHERE key = ?', key);
  return row ? row.value : null;
}

export async function writeMeta(key, value) {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
