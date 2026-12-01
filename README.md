# Electricity Management

Field staff record electrical equipment and later checks. The office can review those records, see what needs repair, and keep the list up to date.

Two people use the app:

- A **surveyor** adds equipment, updates it, and records a check after looking at it.
- An **admin** can do that too, and can also delete equipment, create surveyor accounts, and upload a CSV or Excel sheet of many records at once.

## Parts

| Folder | What it is |
| --- | --- |
| `backend` | The API and the PostgreSQL database. PostGIS stores each asset as a map point. |
| `frontend` | The phone app. It signs in, shows equipment, reports, and a map. |

The phone reads the equipment already stored in the database.

Setup steps for the API are in `backend/README.md`. Notes on the phone's saved copy are in `frontend/README.md`.
