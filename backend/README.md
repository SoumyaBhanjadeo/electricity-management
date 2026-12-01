# Electricity management backend

FastAPI service for equipment records, survey history, and the PostGIS sync feed. Python 3.13 or newer is required. Run every command below from this `backend` directory.

## 1. Check Python and pip

```bash
python3 --version
python3 -m pip --version
```

`python3 --version` should report 3.13 or newer. `python3 -m pip --version` confirms pip is available for that same interpreter.

Install [uv](https://docs.astral.sh/uv/getting-started/installation/) as well. Later steps use it to sync the lockfile and start the dev server.

## 2. Create and activate a virtual environment

```bash
python3 -m venv venv
source venv/bin/activate
```

`python3 -m venv venv` creates the environment in `venv/`. `source venv/bin/activate` switches the shell into it. On Windows, activate with `venv\Scripts\activate`.

## 3. Install dependencies

```bash
pip install -r requirements.txt
uv sync
```

`pip install -r requirements.txt` installs the pinned packages in `requirements.txt`. `uv sync` then synchronizes the environment with `pyproject.toml`, so the FastAPI CLI and the rest of the project dependencies match.

## 4. Configure the environment

PostgreSQL must be running and reachable at the URL in `.env`. Copy the example file and adjust it if your database user, password, or host differ:

```bash
cp .env.example .env
```

The app reads `DATABASE_URL` and `SECRET_KEY` from `.env` on startup. Geometry uses the PostGIS extension in that same database (`CREATE EXTENSION postgis`), not a second database.

## 5. Run the API

```bash
uv run fastapi dev --host 0.0.0.0
```

`uv run fastapi dev --host 0.0.0.0` starts the development server on every network interface and reloads when code changes. A phone on the same Wi-Fi can then reach it. The API is at [http://127.0.0.1:8000](http://127.0.0.1:8000). Interactive docs are at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Tests

With the virtual environment activated:

```bash
pytest
```
