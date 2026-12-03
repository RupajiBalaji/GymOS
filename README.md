# GymOS — Multi-Gym ERP & Member Tracker

A complete, frontend-only multi-gym platform built with **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS**, and **Recharts**, powered by an in-browser mock database (`localStorage['gymos.v1']`) with `BroadcastChannel('gymos')` live sync.

## 1. Run Locally (Zero Config)
```bash
npm install
npm run dev
```
Open **http://localhost:3000** — no environment variables, no backend, and no database setup required.

- **One-click demo login (`/login`)**: Choose **Platform Admin**, **Gym Owner**, **Front Desk**, or **Member** with a single click.
- **Live Demo Studio (`/demo`)**: Dual-frame presentation view with Staff Desk on the left and Member Phone on the right, syncing live.
- **Demo Control Panel**: Floating bottom-left pill to switch users, simulate geofence locations (`Near` / `Far` / `Denied`), simulate QR scans, add walk-in check-ins, reset demo data, or export/import JSON state.

## 2. Demo Accounts (Password: `Demo@12345`)
| Email | Role | Landing Route |
|---|---|---|
| `admin@gymos.test` | Platform Admin | `/admin` |
| `owner.<short>@gymos.test` | Gym Owner | `/gym/<slug>` |
| `desk.<short>@gymos.test` | Gym Desk | `/gym/<slug>` |
| `member1@gymos.test` / `member2` / `member3` | Member | `/app` |
| `expired.ironforge@gymos.test` | Member (Expired) | `/app` |
| `pending.ironforge@gymos.test` | Member (Pending) | `/app` |

*(Shorts: `ironforge`, `pulse`, `titan`, `zenith`, `atlas`.)*

## 3. Checks & Tests
```bash
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest unit tests
npm run build          # Production build
npm run test:e2e       # Playwright E2E tests (against dev/start server)
```

## 4. Deploy to Render
`render.yaml` is pre-configured for a zero-env-var Node web service (`npm ci && npm run build`, `npm run start`, health check `/api/health`).

## 5. Reconnecting Supabase Later
All UI components call only `src/lib/api/index.ts`. The Postgres schema, RLS policies, RPCs, and catalog seeds are preserved in `_future/supabase/`. To switch to production Supabase, replace the re-exports in `src/lib/api/index.ts` with a Supabase implementation of the same async interface.
