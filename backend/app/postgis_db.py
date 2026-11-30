import re
from functools import lru_cache
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.config import settings

BACKEND_ROOT = Path(__file__).resolve().parents[1]
SQL_DIR = BACKEND_ROOT / "sql"


def load_sql(name: str) -> str:
    path = SQL_DIR / name
    return path.read_text(encoding="utf-8")


def split_sql_script(script: str) -> list[str]:
    """Split a SQL file on semicolons, keeping dollar-quoted function bodies intact."""
    parts: list[str] = []
    buf: list[str] = []
    i = 0
    dollar = None
    length = len(script)
    while i < length:
        if dollar is not None:
            if script.startswith(dollar, i):
                buf.append(dollar)
                i += len(dollar)
                dollar = None
                continue
            buf.append(script[i])
            i += 1
            continue
        if script.startswith("--", i):
            newline = script.find("\n", i)
            i = length if newline < 0 else newline + 1
            continue
        if script[i] == "$":
            match = re.match(r"\$[A-Za-z0-9_]*\$", script[i:])
            if match:
                dollar = match.group(0)
                buf.append(dollar)
                i += len(dollar)
                continue
        if script[i] == ";":
            statement = "".join(buf).strip()
            if statement:
                parts.append(statement)
            buf = []
            i += 1
            continue
        buf.append(script[i])
        i += 1
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts


@lru_cache(maxsize=1)
def get_postgis_engine() -> Engine:
    url = settings.POSTGIS_DATABASE_URL.strip()
    if not url:
        raise RuntimeError("POSTGIS_DATABASE_URL is not set")
    return create_engine(url, pool_pre_ping=True)


def apply_sql_file(name: str) -> None:
    script = load_sql(name)
    engine = get_postgis_engine()
    with engine.begin() as conn:
        for statement in split_sql_script(script):
            conn.execute(text(statement))


def run_query(name: str, params: dict | None = None) -> list[dict]:
    statement = text(load_sql(name))
    engine = get_postgis_engine()
    with engine.connect() as conn:
        result = conn.execute(statement, params or {})
        return [dict(row._mapping) for row in result]
