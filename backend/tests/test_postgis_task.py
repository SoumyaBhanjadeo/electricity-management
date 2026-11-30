import time

from app.api_throttle import MinuteRateLimiter
from app.postgis_db import split_sql_script


def test_rate_limiter_spaces_calls(monkeypatch):
    clock = {"now": 0.0}
    slept = []

    def monotonic():
        return clock["now"]

    def sleep(seconds):
        slept.append(seconds)
        clock["now"] += seconds

    monkeypatch.setattr(time, "monotonic", monotonic)
    monkeypatch.setattr(time, "sleep", sleep)

    limiter = MinuteRateLimiter(60)
    limiter.wait()
    limiter.wait()

    assert limiter.min_interval == 1.0
    assert slept == [1.0]


def test_rate_limiter_rejects_zero():
    try:
        MinuteRateLimiter(0)
    except ValueError:
        return
    raise AssertionError("expected ValueError")


def test_sql_files_use_the_required_spatial_operators():
    from pathlib import Path

    sql_dir = Path(__file__).resolve().parents[1] / "sql"
    radius = (sql_dir / "within_radius.sql").read_text()
    viewport = (sql_dir / "in_viewport.sql").read_text()
    nearest = (sql_dir / "nearest_k.sql").read_text()
    delta = (sql_dir / "delta_since.sql").read_text()
    schema = (sql_dir / "schema.sql").read_text()

    assert "ST_DWithin" in radius and "geography" in radius
    assert "ST_MakeEnvelope" in viewport and "&&" in viewport
    assert "<->" in nearest and "LIMIT 10" in nearest
    assert "updated_at >= :since" in delta
    assert "deleted" in delta
    assert "geometry(Point, 4326)" in schema
    assert "latitude" not in schema
    assert "longitude" not in schema


def test_sync_endpoints_serve_delta_and_geojson(client, surveyor_token):
    from sqlalchemy.exc import SQLAlchemyError

    from app.postgis_db import get_postgis_engine

    try:
        with get_postgis_engine().connect() as conn:
            conn.exec_driver_sql("SELECT PostGIS_Version()")
    except (RuntimeError, SQLAlchemyError, OSError):
        return

    headers = {"Authorization": f"Bearer {surveyor_token}"}
    geo = client.get("/api/v1/sync/assets.geojson", headers=headers)
    assert geo.status_code == 200
    assert geo.headers["content-type"].startswith("application/geo+json")
    body = geo.json()
    assert body["type"] == "FeatureCollection"
    assert body["features"]
    assert body["features"][0]["geometry"]["type"] == "Point"
    assert "latitude" not in body["features"][0]["properties"]

    delta = client.get(
        "/api/v1/sync/delta",
        params={"since": "2026-10-01T00:00:00Z"},
        headers=headers,
    )
    assert delta.status_code == 200
    changes = delta.json()["changes"]
    assert any(row["deleted"] is True for row in changes)

    missing = client.get("/api/v1/sync/delta", headers=headers)
    assert missing.status_code == 422


def test_sql_splitter_keeps_function_body_together():
    script = """
    CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
        NEW.updated_at := now();
        RETURN NEW;
    END;
    $$;

    CREATE TABLE IF NOT EXISTS assets (id bigserial);
    """
    parts = split_sql_script(script)
    assert len(parts) == 2
    assert "RETURN NEW" in parts[0]
    assert parts[1].startswith("CREATE TABLE")
