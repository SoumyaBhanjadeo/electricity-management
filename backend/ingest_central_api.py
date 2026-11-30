"""Load assets and their inspection history from the central API into PostGIS.

The script stays at or below CENTRAL_API_MAX_REQUESTS_PER_MINUTE (default 60)
by spacing every HTTP call. Running it again upserts on external_id and does
not rewrite a row whose stored values already match the payload.

Usage (from the backend directory):

    python ingest_central_api.py
"""

import json
import sys
import time
from datetime import date, datetime, timezone
from typing import Any

import httpx
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api_throttle import MinuteRateLimiter
from app.config import settings
from app.postgis_db import apply_sql_file, get_postgis_engine

ASSET_UPSERT = """
INSERT INTO assets (
    external_id, name, asset_type, position, elevation_m, status,
    surveyor, surveyed_on, condition_score, condition_band, updated_at, deleted
) VALUES (
    :external_id, :name, :asset_type,
    ST_SetSRID(ST_MakePoint(:lon, :lat), 4326),
    :elevation_m, :status, :surveyor, :surveyed_on,
    :condition_score, :condition_band, :updated_at, :deleted
)
ON CONFLICT (external_id) DO UPDATE SET
    name = EXCLUDED.name,
    asset_type = EXCLUDED.asset_type,
    position = EXCLUDED.position,
    elevation_m = EXCLUDED.elevation_m,
    status = EXCLUDED.status,
    surveyor = EXCLUDED.surveyor,
    surveyed_on = EXCLUDED.surveyed_on,
    condition_score = EXCLUDED.condition_score,
    condition_band = EXCLUDED.condition_band,
    updated_at = EXCLUDED.updated_at,
    deleted = EXCLUDED.deleted
WHERE (
    assets.name, assets.asset_type, assets.position, assets.elevation_m,
    assets.status, assets.surveyor, assets.surveyed_on,
    assets.condition_score, assets.condition_band, assets.updated_at, assets.deleted
) IS DISTINCT FROM (
    EXCLUDED.name, EXCLUDED.asset_type, EXCLUDED.position, EXCLUDED.elevation_m,
    EXCLUDED.status, EXCLUDED.surveyor, EXCLUDED.surveyed_on,
    EXCLUDED.condition_score, EXCLUDED.condition_band, EXCLUDED.updated_at, EXCLUDED.deleted
)
"""

INSPECTION_UPSERT = """
INSERT INTO inspections (
    external_id, asset_id, surveyed_on, surveyor,
    condition_score, condition_band, attribute_json, updated_at, deleted
) VALUES (
    :external_id,
    (SELECT id FROM assets WHERE external_id = :asset_external_id),
    :surveyed_on, :surveyor, :condition_score, :condition_band,
    CAST(:attribute_json AS jsonb), :updated_at, :deleted
)
ON CONFLICT (external_id) DO UPDATE SET
    asset_id = EXCLUDED.asset_id,
    surveyed_on = EXCLUDED.surveyed_on,
    surveyor = EXCLUDED.surveyor,
    condition_score = EXCLUDED.condition_score,
    condition_band = EXCLUDED.condition_band,
    attribute_json = EXCLUDED.attribute_json,
    updated_at = EXCLUDED.updated_at,
    deleted = EXCLUDED.deleted
WHERE (
    inspections.asset_id, inspections.surveyed_on, inspections.surveyor,
    inspections.condition_score, inspections.condition_band,
    inspections.attribute_json, inspections.updated_at, inspections.deleted
) IS DISTINCT FROM (
    EXCLUDED.asset_id, EXCLUDED.surveyed_on, EXCLUDED.surveyor,
    EXCLUDED.condition_score, EXCLUDED.condition_band,
    EXCLUDED.attribute_json, EXCLUDED.updated_at, EXCLUDED.deleted
)
"""


def stable_timestamp(record: dict) -> datetime:
    """A timestamp that stays the same when the same payload is ingested again."""
    raw = record.get("updated_on") or record.get("updated_at") or record.get("created_on")
    if raw:
        text_value = str(raw).strip()
        if text_value.endswith("Z"):
            text_value = text_value[:-1] + "+00:00"
        parsed = datetime.fromisoformat(text_value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    surveyed = record.get("surveyed_on")
    if surveyed:
        return datetime.fromisoformat(f"{surveyed}T00:00:00+00:00")
    return datetime(1970, 1, 1, tzinfo=timezone.utc)


def _date_or_none(value: Any):
    if value in (None, ""):
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    return date.fromisoformat(str(value)[:10])


class CentralApiClient:
    def __init__(self, base_url: str, username: str, password: str, per_minute: int):
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.limiter = MinuteRateLimiter(per_minute)
        self.http = httpx.Client(timeout=30.0)
        self.token = ""

    def close(self) -> None:
        self.http.close()

    def _request(self, method: str, path: str, **kwargs) -> httpx.Response:
        for _attempt in range(5):
            self.limiter.wait()
            response = self.http.request(method, f"{self.base_url}{path}", **kwargs)
            if response.status_code != 429:
                return response
            retry_after = response.headers.get("Retry-After", "2")
            try:
                delay = max(1.0, float(retry_after))
            except ValueError:
                delay = 2.0
            time.sleep(delay)
        raise RuntimeError(f"Central API kept returning 429 for {path}")

    def login(self) -> None:
        response = self._request(
            "POST",
            "/api/v1/auth/login",
            json={"username": self.username, "password": self.password},
        )
        if response.status_code != 200:
            raise RuntimeError(
                f"Login failed ({response.status_code}): {response.text}"
            )
        self.token = response.json()["access_token"]

    def _auth_headers(self) -> dict:
        return {"Authorization": f"Bearer {self.token}"}

    def iter_assets(self):
        offset = 0
        limit = 100
        total = None
        while total is None or offset < total:
            response = self._request(
                "GET",
                "/api/v1/records",
                params={"offset": offset, "limit": limit},
                headers=self._auth_headers(),
            )
            if response.status_code != 200:
                raise RuntimeError(
                    f"Asset page failed ({response.status_code}): {response.text}"
                )
            body = response.json()
            items = body.get("items") or []
            total = int(body.get("total") or 0)
            if not items:
                break
            yield from items
            offset += limit

    def inspections_for(self, asset_id: str) -> list[dict]:
        response = self._request(
            "GET",
            f"/api/v1/records/{asset_id}/history",
            headers=self._auth_headers(),
        )
        if response.status_code == 404:
            return []
        if response.status_code != 200:
            raise RuntimeError(
                f"History for {asset_id} failed ({response.status_code}): {response.text}"
            )
        body = response.json()
        return body if isinstance(body, list) else []


def asset_params(record: dict) -> dict:
    try:
        lon = float(record["longitude"])
        lat = float(record["latitude"])
    except (KeyError, TypeError, ValueError) as exc:
        raise RuntimeError(
            f"Asset {record.get('asset_id')} is missing a numeric position"
        ) from exc
    return {
        "external_id": str(record["asset_id"]).strip(),
        "name": record.get("name") or "",
        "asset_type": record.get("asset_type") or "unknown",
        "lon": lon,
        "lat": lat,
        "elevation_m": record.get("elevation_m"),
        "status": record.get("status") or "unknown",
        "surveyor": record.get("surveyor"),
        "surveyed_on": _date_or_none(record.get("surveyed_on")),
        "condition_score": record.get("condition_score"),
        "condition_band": record.get("condition_band"),
        "updated_at": stable_timestamp(record),
        "deleted": not bool(record.get("is_active", True)),
    }


def inspection_params(asset_external_id: str, record: dict) -> dict:
    visit_id = record.get("id")
    if visit_id is not None:
        external_id = f"visit:{visit_id}"
    else:
        external_id = ":".join([
            asset_external_id,
            str(record.get("surveyed_on") or ""),
            str(record.get("surveyor") or ""),
            str(record.get("condition_score") or ""),
        ])
    attribute = record.get("attribute_json")
    if attribute is None:
        attribute_json = None
    else:
        attribute_json = json.dumps(attribute)
    return {
        "external_id": external_id,
        "asset_external_id": asset_external_id,
        "surveyed_on": _date_or_none(record.get("surveyed_on")),
        "surveyor": record.get("surveyor") or "unknown",
        "condition_score": int(record.get("condition_score") or 0),
        "condition_band": record.get("condition_band") or "UNKNOWN",
        "attribute_json": attribute_json,
        "updated_at": stable_timestamp(record),
        "deleted": not bool(record.get("is_active", True)),
    }


def ingest() -> None:
    if not settings.CENTRAL_API_USERNAME or not settings.CENTRAL_API_PASSWORD:
        print(
            "Set CENTRAL_API_USERNAME and CENTRAL_API_PASSWORD before ingesting.",
            file=sys.stderr,
        )
        sys.exit(1)
    per_minute = min(60, settings.CENTRAL_API_MAX_REQUESTS_PER_MINUTE)
    if per_minute < 1:
        per_minute = 1

    try:
        apply_sql_file("schema.sql")
    except (RuntimeError, SQLAlchemyError) as exc:
        print(f"Could not prepare the PostGIS database: {exc}", file=sys.stderr)
        sys.exit(1)

    client = CentralApiClient(
        settings.CENTRAL_API_BASE_URL,
        settings.CENTRAL_API_USERNAME,
        settings.CENTRAL_API_PASSWORD,
        per_minute,
    )
    assets_written = 0
    inspections_written = 0
    try:
        client.login()
        engine = get_postgis_engine()
        for asset in client.iter_assets():
            params = asset_params(asset)
            visits = client.inspections_for(params["external_id"])
            with engine.begin() as conn:
                result = conn.execute(text(ASSET_UPSERT), params)
                assets_written += result.rowcount or 0
                for visit in visits:
                    visit_params = inspection_params(params["external_id"], visit)
                    if visit_params["surveyed_on"] is None:
                        continue
                    visit_result = conn.execute(text(INSPECTION_UPSERT), visit_params)
                    inspections_written += visit_result.rowcount or 0
    except (RuntimeError, SQLAlchemyError, httpx.HTTPError) as exc:
        print(f"Ingest failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        client.close()

    print(
        f"Ingest finished. Asset upserts that changed a row: {assets_written}. "
        f"Inspection upserts that changed a row: {inspections_written}."
    )


if __name__ == "__main__":
    ingest()
