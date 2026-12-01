import api from '../config/axiosConfig';
import { createEquipment, updateEquipment, deleteEquipment } from '../services/equipmentService';
import { addInspection } from '../services/inspectionService';
import {
  getDatabase,
  listLocalInspections,
  readMeta,
  updateLocalAsset,
  upsertAsset,
  upsertInspection,
  writeMeta,
} from '../db/database';
import { deviceId, settleAttempt } from './outboxRules';

const FIRST_SYNC = '1970-01-01T00:00:00Z';
let flushTimer = null;
let flushing = false;

function pointOf(change) {
  const raw = change.geojson;
  if (!raw) {
    return null;
  }
  const geo = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!geo.coordinates) {
    return null;
  }
  return { longitude: Number(geo.coordinates[0]), latitude: Number(geo.coordinates[1]) };
}

function latestStamp(changes, fallback) {
  let latest = fallback;
  for (const change of changes) {
    if (change.updated_at && String(change.updated_at) > String(latest)) {
      latest = change.updated_at;
    }
  }
  return latest;
}

export async function pullChanges() {
  const since = (await readMeta('delta_since')) || FIRST_SYNC;
  const { data } = await api.get('/sync/delta', { params: { since } });
  const changes = data.changes || [];
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const change of changes) {
      if (change.entity === 'asset') {
        const point = pointOf(change);
        if (!point) {
          continue;
        }
        await upsertAsset(db, {
          server_id: change.id,
          external_id: change.external_id,
          name: change.name || change.external_id,
          asset_type: change.asset_type || 'pole',
          longitude: point.longitude,
          latitude: point.latitude,
          elevation_m: change.elevation_m,
          status: change.status,
          surveyor: change.surveyor,
          surveyed_on: change.surveyed_on,
          condition_score: change.condition_score,
          condition_band: change.condition_band,
          updated_at: change.updated_at || new Date().toISOString(),
          deleted: change.deleted,
        });
      } else if (change.entity === 'inspection') {
        await upsertInspection(db, {
          server_id: change.id,
          external_id: change.external_id,
          asset_external_id: change.asset_external_id,
          surveyed_on: change.surveyed_on,
          surveyor: change.surveyor,
          condition_score: change.condition_score,
          condition_band: change.condition_band,
          attribute_json: change.attribute_json,
          updated_at: change.updated_at || new Date().toISOString(),
          deleted: change.deleted,
        });
      }
    }
  });
  if (changes.length > 0) {
    await writeMeta('delta_since', latestStamp(changes, since));
  }
  return changes.length;
}

async function insertOutbox(db, id, kind, payload) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO outbox (
      id, kind, payload, status, attempts, next_attempt_at, last_error, created_at, updated_at
    ) VALUES (?, ?, ?, 'pending', 0, ?, NULL, ?, ?)`,
    id,
    kind,
    JSON.stringify(payload),
    now,
    now,
    now,
  );
}

export async function queueEquipmentCreate(record) {
  const db = await getDatabase();
  const id = deviceId();
  const now = new Date().toISOString();
  await upsertAsset(db, {
    server_id: null,
    external_id: record.asset_id,
    name: record.name,
    asset_type: record.asset_type,
    longitude: record.longitude,
    latitude: record.latitude,
    elevation_m: record.elevation_m,
    status: record.status,
    surveyor: record.surveyor,
    surveyed_on: record.surveyed_on,
    condition_score: record.condition_score,
    condition_band: null,
    updated_at: now,
    deleted: false,
  });
  await insertOutbox(db, id, 'create_equipment', record);
  await flushOutbox();
  return id;
}

export async function queueEquipmentUpdate(record) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await updateLocalAsset(db, {
    external_id: record.asset_id,
    name: record.name,
    asset_type: record.asset_type,
    longitude: record.longitude,
    latitude: record.latitude,
    elevation_m: record.elevation_m,
    status: record.status,
    surveyor: record.surveyor,
    surveyed_on: record.surveyed_on,
    condition_score: record.condition_score,
    updated_at: now,
  });
  const waiting = await db.getAllAsync(
    `SELECT id, payload FROM outbox
     WHERE kind = 'create_equipment' AND status != 'synced'`,
  );
  const existing = waiting.find((row) => {
    try {
      return JSON.parse(row.payload).asset_id === record.asset_id;
    } catch {
      return false;
    }
  });
  if (existing) {
    await db.runAsync(
      `UPDATE outbox
       SET payload = ?, status = 'pending', last_error = NULL, next_attempt_at = ?, updated_at = ?
       WHERE id = ?`,
      JSON.stringify(record),
      now,
      now,
      existing.id,
    );
  } else {
    await insertOutbox(db, deviceId(), 'update_equipment', record);
  }
  await flushOutbox();
}

export async function queueCheck(assetId, check) {
  const db = await getDatabase();
  const id = deviceId();
  const now = new Date().toISOString();
  await upsertInspection(db, {
    server_id: null,
    external_id: id,
    asset_external_id: assetId,
    surveyed_on: check.surveyed_on,
    surveyor: check.surveyor,
    condition_score: check.condition_score,
    condition_band: null,
    attribute_json: null,
    updated_at: now,
    deleted: false,
  });
  await db.runAsync(
    `UPDATE assets
     SET condition_score = ?, surveyed_on = ?, surveyor = ?, updated_at = ?
     WHERE external_id = ?`,
    check.condition_score,
    check.surveyed_on,
    check.surveyor,
    now,
    assetId,
  );
  await insertOutbox(db, id, 'create_check', { asset_id: assetId, ...check });
  await flushOutbox();
  return id;
}

async function sendItem(item) {
  const payload = JSON.parse(item.payload);
  if (item.kind === 'create_equipment') {
    await createEquipment(payload);
    return;
  }
  if (item.kind === 'update_equipment') {
    const { asset_id: assetId, ...changes } = payload;
    await updateEquipment(assetId, changes);
    return;
  }
  if (item.kind === 'create_check') {
    const { asset_id: assetId, ...check } = payload;
    await addInspection(assetId, check);
    return;
  }
  if (item.kind === 'delete_equipment') {
    await deleteEquipment(payload.asset_id);
  }
}

function scheduleNextFlush(rows) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const waiting = rows
    .filter((row) => row.status === 'pending')
    .map((row) => new Date(row.next_attempt_at).getTime())
    .filter((time) => !Number.isNaN(time));
  if (waiting.length === 0) {
    return;
  }
  const delay = Math.max(0, Math.min(...waiting) - Date.now());
  flushTimer = setTimeout(() => {
    flushOutbox().catch(() => {});
  }, delay);
}

export async function flushOutbox() {
  if (flushing) {
    return;
  }
  flushing = true;
  try {
    await flushDueItems();
  } finally {
    flushing = false;
  }
}

async function flushDueItems() {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(`UPDATE outbox SET status = 'pending' WHERE status = 'syncing'`);
  const due = await db.getAllAsync(
    `SELECT * FROM outbox
     WHERE status = 'pending' AND next_attempt_at <= ?
     ORDER BY created_at`,
    now,
  );
  for (const item of due) {
    await db.runAsync(
      `UPDATE outbox SET status = 'syncing', updated_at = ? WHERE id = ?`,
      new Date().toISOString(),
      item.id,
    );
    try {
      await sendItem(item);
      await db.runAsync(
        `UPDATE outbox SET status = 'synced', last_error = NULL, updated_at = ? WHERE id = ?`,
        new Date().toISOString(),
        item.id,
      );
    } catch (err) {
      const next = settleAttempt(
        item,
        { ok: false, status: err.status || 0, message: err.message },
        Date.now(),
      );
      await db.runAsync(
        `UPDATE outbox
         SET status = ?, attempts = ?, next_attempt_at = ?, last_error = ?, updated_at = ?
         WHERE id = ?`,
        next.status,
        next.attempts,
        next.next_attempt_at,
        next.last_error,
        new Date().toISOString(),
        item.id,
      );
    }
  }
  const remaining = await db.getAllAsync(
    `SELECT status, next_attempt_at FROM outbox WHERE status = 'pending'`,
  );
  scheduleNextFlush(remaining);
}

export async function pullAndFlush() {
  await getDatabase();
  let pulled = 0;
  try {
    pulled = await pullChanges();
  } catch (err) {
    await flushOutbox();
    throw err;
  }
  await flushOutbox();
  return pulled;
}

export async function listSyncFailures() {
  const db = await getDatabase();
  const rows = await db.getAllAsync(
    `SELECT id, kind, payload, last_error FROM outbox WHERE status = 'failed' ORDER BY updated_at DESC`,
  );
  return rows.map((row) => {
    let assetId = '';
    try {
      assetId = JSON.parse(row.payload).asset_id || '';
    } catch {
      assetId = '';
    }
    return { id: row.id, kind: row.kind, assetId, reason: row.last_error || 'The server rejected this item.' };
  });
}

export { listLocalInspections };
