# Elvrix Management API

FastAPI backend for the Elvrix Management web app (also installed on phones as a PWA). Supabase provides
Postgres, sign-in and file storage.

```
Web app (PWA)                         ┌─ Postgres (tables, SQL functions, row level security)
Phone / PC     ──► FastAPI (this) ───►┼─ Supabase Auth (logins)
                                      └─ Supabase Storage (work files, photos)
```

Clients sign in with Supabase Auth and send the access token to this API as
`Authorization: Bearer <token>`. The API makes every database call as that user, so
the row level security and SQL functions in `supabase/migrations` decide what each
person may see or change. The secret key is used only for account administration
(creating members, resetting passwords) and for removing orphaned uploads.

## Run locally

Requires Python 3.11+.

```bash
python -m venv .venv
.venv/Scripts/activate            # Windows (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt
cp .env.example .env              # then fill in the values
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: http://localhost:8000/docs

## Database

Apply the files in `supabase/migrations` in order, on an empty Supabase project (SQL
editor or `supabase db push`). Then:

1. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".
   Accounts are only created by the founder through this API.
2. Create the founder once:
   `python scripts/create_founder.py --email you@company.com --name "Your Name"`

## Endpoints

| Area | Endpoints |
|---|---|
| Public | `GET /health`, `GET /v1/clock` |
| Me | `GET /v1/me`, `POST /v1/me/check-in`, `GET /v1/me/dashboard`, `GET /v1/me/attendance?month=`, `GET /v1/me/payouts`, `PATCH /v1/me/profile`, `POST /v1/me/avatar`, `POST /v1/me/password` |
| Directory | `GET /v1/people`, `GET /v1/groups`, `GET /v1/holidays` |
| Work | `GET/POST /v1/updates`, `POST /v1/updates/files`, `GET /v1/files/url`, `GET/POST /v1/ideas`, `PATCH/DELETE /v1/ideas/{id}` |
| Founder | `GET /v1/founder/dashboard`, `GET /v1/attendance/day/{date}`, `GET /v1/attendance/changes/{user}`, `PUT /v1/attendance`, `GET /v1/attendance/report?month=&format=csv`, groups, members, payments, settings, holidays |

Errors always look like `{"error": {"code": "SITE_CLOSED", "message": "The site is closed right now."}}`.
Show `message` to people; branch on `code`.

## Tests

```bash
pytest                 # unit and API tests, Supabase mocked
ruff check app
# Live check against a real project (creates and removes its own test data):
E2E_FOUNDER_EMAIL=... E2E_FOUNDER_PASSWORD=... python scripts/e2e_check.py --api http://127.0.0.1:8000
```

## Deploy (Render)

`render.yaml` in the repository root defines both services. In Render: New → Blueprint → pick this repository, then
fill in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and
`CORS_ORIGINS` (your web app URL, e.g. `https://elvrix.vercel.app`). Render is used
instead of a serverless host because work files can be up to 10 MB.
