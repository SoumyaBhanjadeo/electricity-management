"""Run EXPLAIN (ANALYZE) for the four spatial queries and save the plans.

The sample seed is loaded first so the planner has rows and can choose the
GiST indexes. From the backend directory:

    python explain_spatial.py
"""

import sys
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.postgis_db import SQL_DIR, apply_sql_file, get_postgis_engine

QUERIES = {
    "within_radius.sql": {
        "lon": 85.85,
        "lat": 20.24,
        "radius_m": 500,
    },
    "in_viewport.sql": {
        "min_lon": 85.84,
        "min_lat": 20.23,
        "max_lon": 85.86,
        "max_lat": 20.25,
    },
    "nearest_k.sql": {
        "lon": 85.85,
        "lat": 20.24,
    },
    "delta_since.sql": {
        "since": "2026-10-01T00:00:00+00:00",
    },
}


def explain(name: str, params: dict) -> str:
    sql = (SQL_DIR / name).read_text(encoding="utf-8")
    statement = text("EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) " + sql)
    engine = get_postgis_engine()
    with engine.connect() as conn:
        rows = conn.execute(statement, params).scalars().all()
    return "\n".join(rows) + "\n"


def main() -> None:
    try:
        apply_sql_file("schema.sql")
        apply_sql_file("seed_sample.sql")
        for name, params in QUERIES.items():
            plan = explain(name, params)
            out = SQL_DIR / (Path(name).stem + ".explain.txt")
            header = (
                f"-- EXPLAIN (ANALYZE, BUFFERS) of {name}\n"
                f"-- parameters: {params}\n"
            )
            out.write_text(header + plan, encoding="utf-8")
            print(f"wrote {out.name}")
            if name != "delta_since.sql" and "Index" not in plan and "gist" not in plan.lower():
                print(f"warning: {name} plan does not mention an index", file=sys.stderr)
    except (RuntimeError, SQLAlchemyError, OSError) as exc:
        print(f"Could not capture plans: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
