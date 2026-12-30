# Elvrix Management — Web

Next.js web app with a founder portal and a team portal. It talks to the
**Elvrix Management API** (FastAPI, `Elvrix-Management-Backend`) for all data and uses
Supabase only to sign people in. The Android app (`Elvrix-Management-Mobile`) uses the
same API.

## Configure

Create `.env.local` (ignored by git):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000      # the FastAPI server
```

The web app never needs the Supabase secret key. Add the web app's URL to the API's
`CORS_ORIGINS`.

## Run

Use Node.js 22 or later.

```bash
npm ci
npm run dev        # http://localhost:3000
```

Start the API first (see the backend README). Founders sign in with their email at
`/founder/login`; members sign in with their Team ID (e.g. `ELX-001`) at `/team/login`
and set their own password at first sign-in.

## How it fits together

- Sign-in: `@supabase/ssr` stores the session; `src/lib/api.ts` sends its access token
  to the API as a bearer token.
- Data: `src/features/*/queries.ts` call the API. Errors arrive as
  `{ error: { code, message } }` and `message` is shown as is.
- Server time: `GET /v1/clock` drives the clock, site hours and check-in. Members are
  checked in on sign-in and during the check-in window.
- Files: uploads go to `POST /v1/updates/files` and `POST /v1/me/avatar`; downloads use
  five-minute signed links from `GET /v1/files/url`.
- Route guard: `src/proxy.ts` runs before every portal page, checks the login with
  Supabase and the role with `GET /v1/me`, and redirects exactly as `AccountGate` does.
  Login pages and `/closed` stay public.
- Brand: the transparent logo is in `public/brand/elvrix-logo.svg`.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
npx playwright test     # builds with fake service URLs and mocks Supabase Auth and the API
```

`tests/portals.spec.ts` walks the founder and member journeys in Microsoft Edge against
`tests/mock-api.ts`, which follows the API contract. `tests/components.spec.ts` checks the
development-only component library: run `npm run dev`, then
`npx playwright test tests/components.spec.ts --config /dev/null`.

## Deploy (Vercel)

Import the repository in Vercel, set the three `NEXT_PUBLIC_*` variables for Production,
and deploy. Then add the Vercel URL to the API's `CORS_ORIGINS`.
