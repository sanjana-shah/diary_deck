# Diary Deck (paper-room)

An interactive bookshelf website for browsing and comparing paper planners, backed by a small API and a Postgres catalogue of verified planner specifications. The longer-term goal is a recommendation chatbot grounded in manufacturer documentation; see [PROJECT_PLAN.md](PROJECT_PLAN.md) for the roadmap.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | Vanilla JS + CSS, built with [Vite](https://vitejs.dev/) |
| Backend | [FastAPI](https://fastapi.tiangolo.com/) (Python), served with Uvicorn |
| Database | Postgres via `psycopg` |
| Hosting | Vercel (frontend and backend as separate projects) |

## Project layout

```
src/         Frontend: shop scene, shelves, book renderer, API client, catalogue data
public/      Static assets (fonts)
reference/   Planner preview images and attribution
backend/     FastAPI app, catalogue importer, SQL, and tests
tests/       Frontend catalogue data tests
```

## Getting started

### Prerequisites

- Node.js 18+
- Python 3.14 (see `backend/.python-version`)
- A Postgres database (connection string for `DATABASE_URL`)

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then set DATABASE_URL in backend/.env
uvicorn app.main:app --reload
```

The API runs at http://127.0.0.1:8000. The backend reads `backend/.env` (not `.env.local`); variables set in the environment take precedence.

| Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/planners` | List planners (optional `size_id` filter) |
| `GET /api/planners/{id}` | Fetch one planner |

**Database setup.** The database schema is not tracked in this repo (`backend/sql/` is git-ignored). Create the `brands`, `planners` and `planner_sections` tables in your Postgres database, including the columns the importer checks for. If any are missing, the importer lists them and tells you to add them first.

**Importing the catalogue** (from `backend/`, with the venv active). The source data is `src/catalog.json`.

```bash
python import_catalogue.py --validate-only   # check the source; no database connection
python import_catalogue.py                   # read-only preview of inserts/updates
python import_catalogue.py --apply           # write changes in one transaction
```

The import is repeatable: it updates existing entries rather than duplicating them.

**Tests** use the standard library, so no extra install is needed: `python -m unittest` (from `backend/`).

### Frontend

```bash
npm install
cp .env.example .env.local   # VITE_API_BASE_URL defaults to http://127.0.0.1:8000
npm run dev
```

The app runs at http://127.0.0.1:5173. Other scripts: `npm run build`, `npm run preview`.

## Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Frontend | Backend URL. Must be a public HTTPS URL on Vercel builds. |
| `DATABASE_URL` | Backend | Postgres connection string |
| `ALLOWED_ORIGINS` | Backend | Comma-separated frontend origins allowed by CORS |

Real values live in git-ignored files (`.env.local` for the frontend, `backend/.env` for the backend). Only the `.env.example` templates are committed.

## Deployment

Deploy the frontend and `backend/` as two Vercel projects. Set `VITE_API_BASE_URL` on the frontend to the backend's HTTPS URL, and set `DATABASE_URL` and `ALLOWED_ORIGINS` (the frontend's HTTPS URL) on the backend.

## Credits

Planner preview images and their sources are listed in `reference/previews/attribution.json`. The bundled JetBrains Mono font is licensed under the SIL OFL (`public/fonts/OFL.txt`).
