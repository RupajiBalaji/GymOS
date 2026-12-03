# GymOS v2 — Frontend-Only Architecture Plan

## Goal
Deliver a complete, zero-backend, zero-env-var GymOS web application powered by an in-browser mock database (`localStorage['gymos.v1']`) with `BroadcastChannel('gymos')` + `storage` live sync and per-frame sessions (`?as=<email>` + `window.name`).

## Phases
1. **Phase A1 — Cleanup**: Move `supabase/` → `_future/supabase/`. Remove `@supabase/ssr`, `@supabase/supabase-js`, `server-only`, `src/lib/supabase/*`, `src/middleware.ts`, `src/lib/actions/*`, `src/lib/data/*`, `scripts/seed-users.ts`. Update `next.config.ts`, `render.yaml`, `package.json`.
2. **Phase A2 — Mock Backend (`src/lib/mock/`) & API Boundary (`src/lib/api/`)**:
   - `src/types/domain.ts`: Clean domain types mirroring SQL tables/enums.
   - `src/lib/mock/rules.ts`: Pure business logic ported from `0001_schema.sql` (`istToday`, `membershipState`, `computeSubscriptionDates`, `haversineMeters`, `computeDashboard`, `computePeakHours`, `computeAtRisk`, `computeMyStats`, `computePlatformOverview`).
   - `src/lib/mock/seed.ts`: Deterministic `mulberry32` PRNG seeding 5 gyms, plans, ~50 members/gym, 45 days of check-ins (including ~40% today), shifts, announcements, 40 exercises, 30 Indian foods, and demo user fitness history.
   - `src/lib/mock/db.ts`: `localStorage['gymos.v1']` persistence, debounced save, `BroadcastChannel('gymos')` sync, `reset()`, `exportState()`, `importState()`.
   - `src/lib/mock/auth.ts`: Per-frame session (in-memory + `window.name` + `?as=` bootstrap), `signIn`, `signUp` (auto-link by email), `signOut`, `currentUser`.
   - `src/lib/mock/api.ts` & `src/lib/api/index.ts`: All RPCs & CRUD with RLS-style permission checks, simulated 150–350 ms latency, and audit logging.
3. **Phase A3 — Shells, Guards, Demo Controls & Auth**:
   - `useHydrated()`, `<RequireRole>` with friendly 403 page, `AppSwitcher`, floating `DemoControlPanel`, updated `StaffShell` & `MemberShell`.
   - Landing `/`, `/login` (4 Demo Access Cards + email/password form + collapsible demo accounts), `/signup`, `/forgot`, `/account/password`.
4. **Phase B — Full Screens**:
   - Staff `/gym/[slug]/*` (Dashboard, Members, New Member, Member Detail, Renewals, Check-ins, Shifts, Announcements, QR Poster, Lobby, Plans, Staff, Audit, Settings).
   - QR `/g/[slug]/checkin` + Member `/app/*` (Home, Workouts, Diet + Mifflin-St Jeor, Progress, Gym, Shift, Profile, Scan).
   - Admin `/admin/*` (Overview, Create Gym Wizard, Gym Detail) + `/demo` Live Demo Studio (dual live-synced iframes).
5. **Phase C — Tests & Visual Audit**:
   - Vitest unit tests (`rules.ts`, `api.ts` permissions, `format.ts`, `nutrition.ts`, etc.).
   - Playwright E2E suite (no env needed) + browser visual audit at 1440px and 390px, dark and light.
