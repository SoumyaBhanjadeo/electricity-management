# Map

Assets are drawn with OpenLayers. Nearby assets are clustered into one circle so a large set is drawn as groups, not as one marker per asset. PostGIS vector tiles are not used. The colour is the condition band: green Good (8-10), gold Fair (5-7), orange Poor (3-4), red Needs repair (0-2), grey Not checked. A group uses the worst condition inside it. Tap a single asset to open its record. Hold empty ground to start a new equipment record at that point.

The OpenLayers files are stored in the app. The last equipment list is saved on the phone. If the server cannot be reached, the map still opens and shows that saved list, with a note that it is the last copy. If the street tiles cannot load, the points stay on a dark background and a note says the street map is unavailable. If the map view itself cannot start, the same equipment is listed with its colours instead of a blank screen.

# Offline store

The phone keeps survey assets in a local SQLite database and fills it from `GET /api/v1/sync/delta`. A later sync sends the last `updated_at` it stored and applies only that response. It does not call the full GeoJSON feed.

## Why SQLite

`expo-sqlite` stores the database in a file on the phone. A force-close does not clear that file, so unsynced outbox rows and cached assets are still there on the next launch. An in-memory list or `localStorage` would not do that on a native build.

## Why this index

`expo-sqlite` is built without the R-tree module, so a virtual `rtree` table cannot be created on the phone. The viewport uses `assets_viewport_idx` on `(latitude, longitude)` instead:

```sql
SELECT external_id
FROM assets INDEXED BY assets_viewport_idx
WHERE deleted = 0
  AND latitude >= :south AND latitude <= :north
  AND longitude >= :west AND longitude <= :east;
```

The query plan is a search of that index. It does not scan the whole `assets` table. The table can hold 40,000 points; the map only reads the points inside the rectangle. The create statements use `IF NOT EXISTS`, so opening the database again does not fail when the tables are already there.

## Outbox

New equipment, edits, and checks are inserted into `outbox` before the request is sent. Each row has an id created on the device. The upload sets that row to `syncing` first. If the app is killed during the request, the next launch puts `syncing` rows back to `pending` and sends the same row again.

For new equipment, the equipment code is the server's unique key. A retry that gets "already exists" is marked synced, so the retry does not create a second asset. A check uses `POST /records/{id}/history`, which has no device id. If the server saved the check and the phone died before marking the outbox row synced, the retry can save that check a second time.

Rejected requests are not retried. This API reports those as 400. 409 and 422 are treated the same way. The equipment list shows the reason. Network failures, 408, 429, and 5xx wait 1s, then 2s, then 4s, up to 5 minutes, and the wait is stored on the outbox row.

## Migration

`src/db/migrations.js` version 1 creates the tables. Version 2 adds `outbox.updated_at`. `PRAGMA user_version` records what has already run. Rows inserted before version 2 are still in `outbox` after the upgrade.
