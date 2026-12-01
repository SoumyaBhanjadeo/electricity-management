import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.postgis_db import run_query
from app.security import require_surveyor

router = APIRouter(
    prefix="/api/v1/sync",
    tags=["PostGIS sync"],
    dependencies=[Depends(require_surveyor)],
)


def _parse_since(raw: str) -> datetime:
    text = raw.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="since must be an ISO-8601 timestamp, for example 2026-11-01T00:00:00Z",
        ) from exc
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _json_ready(value):
    if isinstance(value, datetime):
        return value.isoformat()
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if isinstance(value, str):
        stripped = value.lstrip()
        if stripped.startswith("{") or stripped.startswith("["):
            try:
                return json.loads(value)
            except json.JSONDecodeError:
                return value
    return value


@router.get("/delta")
def changes_since(since: str = Query(..., description="Return rows with updated_at >= this time")):
    """Rows created, changed, or soft-deleted since the given time."""
    moment = _parse_since(since)
    try:
        rows = run_query("delta_since.sql", {"since": moment})
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Could not read geometry from this database. Enable PostGIS with CREATE EXTENSION postgis.",
        ) from exc

    changes = []
    for row in rows:
        item = {key: _json_ready(val) for key, val in row.items()}
        changes.append(item)
    return {
        "since": moment.isoformat(),
        "count": len(changes),
        "changes": changes,
    }


@router.get("/assets.geojson")
def assets_geojson():
    """GeoJSON FeatureCollection of assets that are not soft-deleted."""
    try:
        rows = run_query("assets_geojson.sql")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Could not read geometry from this database. Enable PostGIS with CREATE EXTENSION postgis.",
        ) from exc

    payload = rows[0]["feature_collection"] if rows else {
        "type": "FeatureCollection",
        "features": [],
    }
    if isinstance(payload, str):
        payload = json.loads(payload)
    return JSONResponse(content=payload, media_type="application/geo+json")
