# BusConnect Web

Passenger-facing frontend for **BusConnect** — a modern Sri Lanka bus-booking
platform. Stack: **Next.js 16 (App Router) + BusConnect-api (NestJS)** for
everything — catalog reads, auth, and money/seat writes all go through the
API now; there's no direct-to-database read path.

This one Next.js app also serves the operator dashboard (`/operator`) and
admin dashboard (`/admin`), gated by role.

## Auth

Phone/password sign-in (`/login`), backed by the API's own `/auth/*` JWT
endpoints — see `src/lib/auth/client-factory.ts` and
`src/lib/supabase/{client,server}.ts`. The directory name is historical: it
used to wrap `@supabase/ssr`, but now implements the same `.auth.*` method
shape against BusConnect-api directly. The session lives in two plain
cookies, shared across every `*.busconnect.lk` subdomain via
`src/lib/supabase/cookie-domain.ts` so signing in once on the main site also
signs you in on `operator.busconnect.lk` / `admin.busconnect.lk`.

## What's here

- **Search** — home page (`/`) loads the location catalog from
  `GET /public/locations` and renders a from/to/date form; `/search` calls
  `GET /search` and lists matching trips.
- **API client** (`src/lib/api.ts`) — typed wrapper for every BusConnect-api
  endpoint, public and authenticated.
- **Uploads** (`src/lib/storage.ts`) — logos, photos, route/offer images
  upload straight from the browser to Cloudflare R2 via a short-lived
  presigned URL the API hands out (`POST /uploads/presign`); bytes are
  validated client-side against the file's actual signature
  (`src/lib/validate-upload.ts`) before upload, not the browser-reported
  MIME type.
- **Operator dashboard** (`/operator`) — fleet, crew, journeys/timetable,
  revenue, payouts.
- **Admin dashboard** (`/admin`) — operator/bus/pilot approvals, master data,
  refunds, payout settlement.

## Setup

```bash
npm install
# set NEXT_PUBLIC_API_BASE_URL if BusConnect-api isn't on http://localhost:3000/api

npm run dev          # http://localhost:3000
```

The home page needs the `locations` table populated on the API side — see
`BusConnect-api/README.md`.

## Scripts

| command | what |
|---|---|
| `npm run dev` | dev server (Turbopack) |
| `npm run build` | production build + typecheck |
| `npm run lint` | ESLint |

## Deployment

Plain `rsync` + SSH to a self-managed VPS: `npm ci && npm run build`, then
`pm2 restart busconnect-web --update-env`. nginx sits in front as the
reverse proxy.
