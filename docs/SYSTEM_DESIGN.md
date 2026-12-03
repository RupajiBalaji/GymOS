# GymOS — System Design & Data Flow

> Audience: (1) the builder (Balaji) and (2) the AI coding agent (Antigravity). Treat this file as the **source of truth**.
> The database (`supabase/migrations/*.sql`) is **already designed, written and tested** — do not redesign it; build the app on top of it.
> If this document and the SQL disagree, the SQL wins; flag the difference in your final report.

---

## 1. What we are building

A multi-gym platform ("GymOS") with three kinds of users:

| Who | Where they work | Core job |
|---|---|---|
| **Platform admin** (Balaji) | `/admin` | Create gyms + owner accounts, compare gyms |
| **Gym owner** | `/gym/[slug]/…` (all pages) | Analytics, plans, staff, audit, QR, settings |
| **Gym executive / desk** | `/gym/[slug]/…` (limited pages) | Add/remove members, **manually record subscriptions** (no payment gateway), approve gym shifts, daily attendance |
| **Member** | `/app/…` (mobile-first) | Scan wall QR → check-in, log workouts, log diet, track progress, request gym shift |

Pilot size: **5 gyms**, ~300 members each. Money is **never processed** — the desk types in what the member paid (cash/UPI/card/bank) and the plan dates.

### Product principles
1. **Check-in must take < 5 seconds** and never double-count.
2. **A gym can never see another gym's data**; staff can never see a member's workouts/diet. Enforced by the database (RLS), not just the UI.
3. **Nothing is destroyed**: members are soft-removed, subscriptions are voided (never edited), everything important is in the audit log.
4. Mobile-first for members, desktop-first (but responsive) for staff.
5. Honest empty/loading/error states everywhere. No dead buttons.

---

## 2. Architecture

```
┌──────────────────────────── Browser / PWA ───────────────────────────┐
│  Member phone (camera scans wall QR → opens URL)   Staff desktop     │
└───────────────┬───────────────────────────────────────┬──────────────┘
                │ HTTPS                                 │ HTTPS
                ▼                                       ▼
        ┌────────────────────── Render Web Service ───────────────────┐
        │  Next.js (App Router, TypeScript)                           │
        │   • middleware.ts  → refresh Supabase session cookie,       │
        │                      coarse route protection                │
        │   • Server Components → read data (user's JWT → RLS)        │
        │   • Server Actions   → write data via supabase.rpc()        │
        │   • lib/supabase/admin.ts (service role, server-only):      │
        │        ONLY for creating auth users (staff / owners / demo) │
        └──────────────┬──────────────────────────────────────────────┘
                       │ supabase-js over HTTPS (PostgREST + GoTrue)
                       ▼
        ┌────────────────────── Supabase ─────────────────────────────┐
        │  Auth (email+password; JWT)                                 │
        │  Postgres: tables + RLS + SECURITY DEFINER RPCs + triggers  │
        │  (Storage: not needed in MVP)                               │
        └─────────────────────────────────────────────────────────────┘
```

**Key rules**
- The Next.js server talks to Supabase **as the logged-in user** (anon key + user's session cookie). So RLS always applies. The **service-role key is used in exactly one file** and only after an explicit role check.
- All state-changing business actions go through **RPC functions** (`record_subscription`, `checkin_via_qr`, …). The app never writes to `subscriptions`, `checkins`, `shift_requests`, `audit_events` directly (the DB has no policies allowing it anyway).
- No `DATABASE_URL` / connection pooler needed: the app uses supabase-js over HTTPS.
- **Region (important):** Render has no Mumbai region. Put Supabase in **Singapore (ap-southeast-1)** and Render in **Singapore** so app↔DB latency is a few ms. (Mumbai only matters later, when moving to AWS — see §15.)

### Tech stack (fixed)
| Concern | Choice |
|---|---|
| Framework | Next.js (latest stable, App Router) + TypeScript (strict) |
| Styling | Tailwind CSS + shadcn/ui (Radix) + `lucide-react` |
| Data/auth | `@supabase/ssr` + `@supabase/supabase-js` |
| Forms/validation | `react-hook-form` + `zod` |
| Charts | `recharts` (+ custom SVG heatmap) |
| QR | `qrcode` (generate SVG/PNG data URL) |
| Toasts / theme | `sonner`, `next-themes` |
| Dates | `date-fns` + `date-fns-tz` (always `Asia/Kolkata`) |
| Motion | `motion` (framer-motion successor) — subtle only |
| Command palette | shadcn `Command` (cmdk) |
| Tests | Vitest (unit) + Playwright (e2e) |
| Hosting | Render Web Service (`render.yaml`) |

---

## 3. Repository structure

```
gymos/
├─ README.md
├─ ANTIGRAVITY_MASTER_PROMPT.md
├─ docs/SYSTEM_DESIGN.md                     ← this file
├─ render.yaml
├─ .env.example
├─ supabase/
│  ├─ migrations/0001_schema.sql             ✅ done + tested
│  ├─ migrations/0002_seed_catalog.sql       ✅ exercises + Indian foods
│  ├─ seed_demo.sql                          ✅ 5 gyms, ~255 members, 45 days history
│  └─ tests/                                 ✅ local RLS test harness
├─ scripts/
│  └─ seed-users.ts                          (TO BUILD) demo staff/member logins
├─ src/
│  ├─ middleware.ts
│  ├─ app/
│  │  ├─ layout.tsx · globals.css · manifest.ts · not-found.tsx · error.tsx
│  │  ├─ page.tsx                            landing / role router (redirects)
│  │  ├─ (auth)/login · signup · forgot · account/password
│  │  ├─ g/[slug]/checkin/page.tsx           ★ QR landing (public URL on wall poster)
│  │  ├─ app/                                MEMBER area (mobile-first)
│  │  │  ├─ layout.tsx (bottom nav) · page.tsx (Home)
│  │  │  ├─ workouts/ · workouts/new · workouts/[id]
│  │  │  ├─ diet/ · progress/ · gym/ · shift/ · profile/
│  │  ├─ gym/[slug]/                         STAFF area (sidebar layout)
│  │  │  ├─ layout.tsx (role guard + gym switcher) · page.tsx (Dashboard)
│  │  │  ├─ members/ · members/new · members/[id]
│  │  │  ├─ renewals/ · checkins/ · shifts/ · announcements/
│  │  │  ├─ qr/ (poster) · lobby/ (entrance display)
│  │  │  ├─ plans/        (owner)   ├─ staff/    (owner)
│  │  │  ├─ audit/        (owner)   └─ settings/ (owner)
│  │  ├─ admin/ (page, gyms/new, gyms/[id])  PLATFORM ADMIN
│  │  └─ api/health/route.ts
│  ├─ components/ ui/ (shadcn) · layout/ · members/ · charts/ · member-app/ · shared/
│  ├─ lib/
│  │  ├─ supabase/ client.ts · server.ts · admin.ts(server-only) · middleware.ts
│  │  ├─ auth/ context.ts (getAuthContext) · guards.ts
│  │  ├─ data/ (typed query fns, one file per domain)   ← only place that calls supabase
│  │  ├─ actions/ (server actions, one file per domain)
│  │  ├─ validation/ (zod schemas)
│  │  ├─ format.ts (₹, dates IST, phone) · badges.ts · streaks.ts · errors.ts
│  └─ types/database.ts                      (generated or hand-written types)
└─ tests/ unit/ · e2e/
```

---

## 4. Authentication, sessions, role resolution

- **Login:** Supabase email + password. (For the 24 h build, turn **off** "Confirm email" in Supabase Auth settings; turn it back on with custom SMTP (e.g. Resend) before real launch.)
- **Self sign-up** is for **members only**. A staff account is never created by self-sign-up; owners/desk are created by an owner/admin via a server action using the service-role admin API (temp password shown once; user flagged `must_change_password` in `user_metadata`, app forces `/account/password`).
- **Linking a person to a gym:** the desk adds a member with **email** (and phone). When that person signs up with the same email, DB trigger `handle_new_user` links `members.user_id`. If they signed up *before* being added, the app calls RPC `link_my_memberships()` after every login.
- **`getAuthContext()`** (cached per request, `server-only`) returns:
  ```ts
  { user, profile,
    isPlatformAdmin: boolean,
    staffRoles: {gym_id, slug, name, role}[],      // from staff_roles ⨝ gyms (own rows readable)
    memberships: MemberOverview[] }                // from member_overview where user_id = me
  ```
- **Landing redirect (`/`)**: not logged in → marketing/login. Admin → `/admin`. Staff of ≥1 gym → `/gym/{first-slug}` (gym switcher if >1). Else member → `/app`. A user who is both staff and member sees a **mode switcher** in the user menu.
- **`next` param:** after login, redirect to `next` only if it starts with `/` and not `//` (open-redirect protection). QR flow depends on this.
- **Layout guards:** `/admin/*` requires admin; `/gym/[slug]/*` requires a staff role for that slug (or admin); owner-only pages additionally require `gym_owner`; `/app/*` requires login. Guards run in layouts (server) **and** the DB re-checks everything. UI hiding is cosmetic.

---

## 5. Route map with data contracts

`R` = reads (table/view/RPC), `W` = writes (RPC only unless stated).

### Public / auth
| Route | Purpose | Data |
|---|---|---|
| `/login`, `/signup`, `/forgot` | auth | Supabase Auth; after login `rpc('link_my_memberships')` |
| `/g/[slug]/checkin?k=KEY` | **QR landing** | If logged out → `/login?next=…`. Then optional geolocation → `W rpc('checkin_via_qr', {p_slug,p_key,p_lat,p_lng})` → renders result by `status` (§8) |

### Member (`/app`)
| Route | Purpose | Data |
|---|---|---|
| `/app` | Home: pass card, streak, week dots, today's calories/water, announcements, crowd | R `member_overview` (own), `rpc('my_stats')`, `checkins` (own, last 7d), `meal_logs`+`water_logs`+`diet_targets` (today), `announcements`, `rpc('gym_crowd')` |
| `/app/workouts` | History list | R `workout_sessions` ⨝ `workout_sets` aggregate |
| `/app/workouts/new` | Log session | R `exercises`, last sets per exercise; W insert `workout_sessions`, `workout_sets` (own RLS) |
| `/app/workouts/[id]` | Detail, volume, PRs, delete | R/W own |
| `/app/diet` | Day diary, macros, water, targets | R/W `meal_logs`, `water_logs`, `diet_targets`, `food_items` |
| `/app/progress` | Weight chart, calendar heatmap, PRs, badges | R `body_metrics`, `checkins`, `workout_sets`, `my_stats` |
| `/app/gym` | My gym info, announcements, crowd, plan & expiry, attendance history | R `member_overview`, `subscriptions` (own), `announcements`, `gym_crowd` |
| `/app/shift` | Request/cancel gym shift, status timeline | R `gyms`, `shift_requests` (own); W `rpc('request_shift')`, `rpc('cancel_shift')` |
| `/app/profile` | Profile, goal, theme, password, sign-out | R/W `profiles`, `diet_targets` |

### Staff (`/gym/[slug]`)
| Route | Roles | Purpose | Data |
|---|---|---|---|
| `/` Dashboard | owner, desk | KPIs, charts, renewals, at-risk, live feed | `rpc('gym_dashboard')`, `rpc('gym_peak_hours')`, `rpc('gym_at_risk')`, `member_overview`, `checkins` |
| `/members` | owner, desk | Directory: search, filter by `membership_state`, sort, paginate (URL params), CSV export | R `member_overview` |
| `/members/new` | owner, desk | Add member (+ optional "record first subscription" in the same flow) | W insert `members` (RLS) → `rpc('record_subscription')` |
| `/members/[id]` | owner, desk | Profile, subscriptions timeline, attendance calendar; actions: **Record subscription / Renew**, **Void**, **Edit**, **Remove / Restore**, **Manual check-in**, WhatsApp link | R `member_overview`, `subscriptions`, `checkins`; W RPCs `record_subscription`, `void_subscription`, `remove_member`, `restore_member`, `desk_checkin`; update `members` (RLS) |
| `/renewals` | owner, desk | Expiring ≤ 7/15/30 days + recently expired, one-tap WhatsApp reminder, "Renew" | R `member_overview` |
| `/checkins` | owner, desk | Today's live list (poll 20 s), search + manual check-in, date picker | R `checkins`⨝`members`; W `rpc('desk_checkin')` |
| `/shifts` | owner, desk | Tabs: **Outgoing requests** (approve/reject) · **Incoming** (pending activation → "Record subscription") · History | R `shift_requests`, `members`; W `rpc('decide_shift')`, `rpc('record_subscription')` |
| `/announcements` | owner, desk | CRUD | R/W `announcements` (RLS) |
| `/qr` | owner, desk | Wall poster (print), copy link, **Rotate key** (owner only) | R `gym_secrets`; W `rpc('rotate_checkin_key')` |
| `/lobby` | owner, desk | Full-screen entrance display: QR, crowd meter, latest check-ins ("Welcome Rohan 🔥 12-day streak"), announcements | `gym_secrets`, `checkins`, `gym_crowd` |
| `/plans` | **owner** | Plans CRUD (name, days, ₹ price, active) | R/W `plans` (RLS) |
| `/staff` | **owner** | List staff, add desk user, remove desk user | R `rpc('gym_staff_list')`; W via server action (service role) + `staff_roles` |
| `/audit` | **owner** | Filterable audit log | R `audit_events` (`meta.actor_name`) |
| `/settings` | **owner** | Gym details, capacity, geofence (enforce, radius, "use my location") | W update `gyms` (RLS: owner) |

### Platform admin (`/admin`)
| Route | Purpose | Data |
|---|---|---|
| `/admin` | All gyms comparison table + KPI cards | `rpc('platform_overview')` |
| `/admin/gyms/new` | Create gym + owner account + seed default plans | W insert `gyms` (admin RLS) → service-role create user → `staff_roles` → insert `plans` |
| `/admin/gyms/[id]` | Gym detail, toggle active, owner accounts | R `gyms`, `rpc('gym_staff_list')` |

---

## 6. Data model (summary — see SQL for truth)

```
auth.users ─1:1─ profiles
auth.users ─*──* staff_roles *──1 gyms           (role: platform_admin | gym_owner | gym_desk)
gyms ─1:1─ gym_secrets (checkin_key)
gyms ─1:*─ plans
gyms ─1:*─ members ─1:*─ subscriptions   (snapshot plan_name/amount; void, never edit)
                    └1:*─ checkins        (unique member_id + checkin_date  → idempotent)
members.user_id → auth.users (nullable until the person signs up)
shift_requests: from_member_id/from_gym_id → to_gym_id → new_member_id
announcements, audit_events (append-only, includes meta.actor_name)
Private to the user: workout_sessions ─1:*─ workout_sets, meal_logs, diet_targets, water_logs, body_metrics
Catalogs: exercises, food_items (is_global rows + user custom rows)
View: member_overview (derives membership_state)
```

### `membership_state` (derived in `member_overview`)
`pending` (shift/new, no plan yet) · `no_plan` · `active` (ends_on > today+7) · `expiring` (ends_on ≤ today+7) · `expired` · `removed` · `shifted_out`

| State | Badge color token | Can scan QR? |
|---|---|---|
| active / expiring | success / ember | ✅ (needs a non-void subscription covering **today**) |
| pending | info | ❌ → "Waiting for gym to activate you" |
| expired / no_plan | danger | ❌ → "Plan expired on …" |
| removed / shifted_out | muted | ❌ |

### Shift request state machine
```
pending ──(old gym desk approves)──► approved ──(new gym desk records 1st subscription)──► completed
   │                                    └ old member row → shifted_out; NEW member row at target gym = pending
   ├──(old gym rejects)──► rejected
   └──(member cancels)───► cancelled
```
Workout/diet history is tied to the **user**, not the gym, so it follows the member automatically. Attendance history stays with the gym that recorded it; `my_stats()` streaks span all gyms.

---

## 7. RPC catalogue (all exist in SQL; all require login)

| RPC | Caller | Returns | Notable errors |
|---|---|---|---|
| `checkin_via_qr(p_slug,p_key,p_lat?,p_lng?)` | member | jsonb `{status, …}` | status codes in §8 |
| `desk_checkin(p_member)` | staff | `{status: ok|already|expired|not_active}` | forbidden |
| `record_subscription(p_member,p_plan,p_starts?,p_amount_paise?,p_mode?,p_note?)` | staff | uuid | forbidden, member_not_active, plan_not_found |
| `void_subscription(p_sub,p_reason)` | staff | void | reason_required |
| `remove_member(p_member,p_reason)` / `restore_member(p_member)` | staff | void | reason_required |
| `request_shift(p_from_member,p_to_gym,p_reason?)` / `cancel_shift(p_request)` | member | uuid / void | same_gym, member_not_active, unique `shift_one_pending` |
| `decide_shift(p_request,p_approve,p_note?)` | **from-gym** staff | void | already_decided |
| `rotate_checkin_key(p_gym)` | owner | text (new key) | forbidden |
| `gym_dashboard(p_gym)` | staff | jsonb KPIs (§10) | forbidden |
| `gym_peak_hours(p_gym)` | staff | rows `(dow,hour,visits)` IST, last 56 d | |
| `gym_at_risk(p_gym,p_days=14)` | staff | rows | |
| `gym_crowd(p_gym)` | staff/member of gym | int (last 90 min) | |
| `gym_staff_list(p_gym)` | owner | rows | |
| `platform_overview()` | admin | rows | |
| `my_stats()` | member | `{total_visits, visits_30d, current_streak, longest_streak}` | |
| `link_my_memberships()` | any | int | |

Money is **integer paise** (`amount_paise`). UI converts: `₹` + `Intl.NumberFormat('en-IN')`. Input fields take rupees; convert ×100 on submit.

---

## 8. Core data flows (step by step)

### 8.1 QR check-in (the hero flow)
1. Owner prints poster from `/gym/[slug]/qr`. QR encodes `https://<APP_URL>/g/<slug>/checkin?k=<checkin_key>`.
2. Member scans with the **phone camera** → browser opens the URL.
3. Not logged in → `/login?next=/g/<slug>/checkin?k=…` → after login returns here.
4. Page (client component) shows "Checking you in…". If gym has `geofence_enforced`, ask browser location first (fail gracefully with a clear message).
5. Server action calls `rpc('checkin_via_qr')` with the **user's** session.
6. Render by `status`:

| status | Screen |
|---|---|
| `ok` | Full-screen success: animated check ring, "Welcome, {name}", streak flame (+1), days left on plan, crowd count, buttons **Log workout** / **Done**. `navigator.vibrate(30)`. Auto-offer workout logger. |
| `already` | Friendly "You're already checked in today ✓" + quick actions. |
| `expired` | Red state: plan ended {date}. "Please renew at the front desk." Show gym phone. |
| `pending_activation` | Info: "Your shift to {gym} is approved. Ask the front desk to activate your plan." |
| `not_member` | "You're not a member of {gym}. Ask the desk to add your email: {email}". |
| `bad_key` | "This QR is outdated. Ask the desk for the new poster." |
| `gym_not_found` | 404-style. |
| `location_required` / `too_far` | Explain + retry button; show distance. |
| `unauthenticated` | Redirect to login with `next`. |

### 8.2 Desk adds a member and records the first subscription (manual, no gateway)
1. Desk opens `/members/new`: name*, phone* (`^[6-9]\d{9}$`), email, emergency contact, notes. Duplicate phone in the gym → inline error (DB unique index).
2. Optional step 2 (same page): choose plan → start date (default today) → amount (default plan price, editable) → mode (cash/upi/card/bank/other) → note.
3. Insert `members` (RLS), then `rpc('record_subscription')`. Success toast + go to member page.
4. Member later signs up with that email → auto-linked (§4).

### 8.3 Renewal
`/members/[id]` → **Record subscription**. Default start = day after current `ends_on` if still running, else today (mirrors server). Dialog shows computed end date and amount. Never edits history: mistakes → **Void** (reason required) + record again.

### 8.4 Removing a member
**Remove** dialog requires a reason (dropdown: Relocated / Cost / Injury / Lost interest / Switched gym / Other + free text). Calls `remove_member`. Member row stays (history preserved), disappears from default lists (filter chip "Removed" shows them), can be **Restored**. Removed reasons feed the churn chart.

### 8.5 Gym shifting
1. **Member** `/app/shift`: sees current gym + list of other active gyms (name, city, live crowd optional) → picks one → reason → `request_shift`. UI shows a 3-step timeline: *Requested → Approved by {old gym} → Activated at {new gym}*.
2. **Old gym desk** `/shifts` → Outgoing → Approve/Reject (+note) → `decide_shift`.
   On approve: old membership closes (`shifted_out`, reason "shifted"), a **pending** membership appears at the new gym.
3. **New gym desk** `/shifts` → Incoming (pending activation) → **Record subscription** → member becomes `active`, request becomes `completed`.
4. Dashboard KPIs "Shifted out/in (30 d)" and churn reasons update. Member keeps all workout/diet data.

### 8.6 Member workout log
`/app/workouts/new`: choose muscle-group chips or preset (Push/Pull/Legs/Full) → add exercises (search global + custom; "create custom") → per exercise a sets table (reps, kg; "copy previous set"; hint "Last time: 8 × 60 kg") → optional duration timer → save session (+sets in one transaction via a server action using two inserts; on failure show error, nothing half-saved: insert session, then sets; if sets fail delete the session).
PR detection: for each exercise compare max weight (and e1RM = w×(1+reps/30)) with history → show 🏆 badge on save.

### 8.7 Member diet log
`/app/diet`: date navigator (default today IST). Four meals. Add food: search `food_items` (ilike) → qty multiplier (0.5, 1, 1.5, 2 or custom) → snapshot macros into `meal_logs` (calories/protein/carbs/fat = item × qty). Quick add (manual calories). Water: +250 ml buttons → upsert `water_logs`. Targets editable (`diet_targets`). Ring = consumed/target; macro bars; weekly bar chart.

### 8.8 Staff dashboard
One server component calls `gym_dashboard`, `gym_peak_hours`, `gym_at_risk` in **parallel** (`Promise.all`). Live feed polls `checkins` every 20 s (client). No realtime required.

### 8.9 Creating a gym (admin) / staff (owner)
Server action (service role, after verifying caller is admin / owner of that gym using the **user** client): create auth user (`email_confirm: true`, temp password, `user_metadata: {full_name, must_change_password: true}`) → insert `staff_roles` → return temp password once. Admin gym creation also inserts default plans (Monthly 30 d ₹1,200 · Quarterly 90 d ₹3,300 · Annual 365 d ₹10,500 — editable).

---

## 9. Security model

| Layer | Control |
|---|---|
| Database | RLS on **every** table; deny-by-default; staff scoped by `has_gym_role`/`is_gym_staff`; member data by `auth.uid()`; fitness data owner-only (staff/admin get 0 rows — tested); `gym_secrets` hidden from members; functions revoked from `anon`/public. |
| Writes | Only through SECURITY DEFINER RPCs that re-check role + write `audit_events`. |
| Session | `@supabase/ssr` cookies (httpOnly via server client), middleware refresh. |
| Secrets | Service-role key only in `lib/supabase/admin.ts` with `import 'server-only'`; never `NEXT_PUBLIC_`. |
| Input | zod on every server action; phone/email regex; max lengths; amounts as integers. |
| Output | React escaping; **no** `dangerouslySetInnerHTML`; `target="_blank"` links have `rel="noopener noreferrer"`. |
| Headers | CSP (self + Supabase URL), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, HSTS via Render. |
| Abuse | Per-user + per-IP throttle on login and check-in actions (simple in-memory token bucket now; Upstash/Redis later). One check-in/day is enforced by DB regardless. |
| QR | Key in URL; rotating key (owner) invalidates old posters; optional geofence; always requires login + active membership. Roadmap: rotating HMAC token on lobby screen. |
| Privacy | Collect minimum PII; consent text on sign-up (diet & fitness data are personal; never visible to gym). Roadmap: export/delete my data (DPDP). |
| Audit | `subscription.recorded|voided`, `member.removed|restored`, `checkin.desk`, `shift.*`, `gym.qr_rotated` with actor name. |

**Threats considered:** cross-gym read (RLS-tested), desk privilege escalation (owner-only RPCs/policies), member spoofing another's check-in (RPC uses `auth.uid()`), photographed QR (login + membership + daily limit + optional geofence + rotate), double submit (unique index), IDOR via URL ids (RLS), service-role leak (isolated file), open redirect (`next` validation).

---

## 10. Analytics definitions (exact)

| KPI | Definition |
|---|---|
| Active members | `membership_state ∈ {active, expiring}` |
| Expiring 7 d | `membership_state = expiring` |
| Check-ins today | rows with `checkin_date = IST today` |
| In gym now | check-ins in the last 90 minutes (crowd meter = in_gym_now / capacity) |
| New (30 d) | `joined_on ≥ today−30` |
| Shifted out / in (30 d) | approved/completed shift requests decided in last 30 d |
| Removed (30 d) | removed, `removed_reason ≠ 'shifted'`, last 30 d |
| Retention 30 d | of members with a plan covering *today−30*, % still active with a plan covering ≥ today |
| Churn reasons | `removed_reason` distribution for removed/shifted members, last 90 d |
| At-risk | active/expiring members, joined > N days ago, no check-in in N days (default 14) |
| Peak hours | check-ins by IST day-of-week × hour, last 56 days (heatmap 05:00–22:00) |

---

## 11. Error → UX mapping

| DB message / SQLSTATE | UI copy |
|---|---|
| `forbidden` / 42501 | "You don't have permission to do that." (and log) |
| `reason_required` | Inline field error on reason |
| `member_not_active` | "This member isn't active." |
| `plan_not_found` | "That plan is no longer available. Refresh." |
| `same_gym` | "Pick a different gym." |
| unique `shift_one_pending` | "You already have a pending shift request." |
| unique `members_gym_phone_uq` | "A member with this phone already exists in this gym." |
| network/unknown | Toast "Something went wrong. Try again." + `console.error` + Sentry (if configured) |

Centralize in `lib/errors.ts` (`toUserMessage(error)`).

---

## 12. Setup & deployment

### Supabase (≈10 min)
1. New project, region **Singapore**. Save DB password.
2. SQL Editor → run, in order: `0001_schema.sql` → `0002_seed_catalog.sql` → `seed_demo.sql`.
3. Auth → Providers → Email: enable; **disable "Confirm email"** (demo). Auth → URL config: Site URL = Render URL (and `http://localhost:3000` for dev).
4. Copy: Project URL, anon/publishable key, service-role/secret key.
5. Run `npm run seed:users` (creates demo logins, §12.1) once.

### Env vars (`.env.local` and Render)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=        # anon or publishable key
SUPABASE_SERVICE_ROLE_KEY=            # SERVER ONLY (secret key)
NEXT_PUBLIC_APP_URL=http://localhost:3000   # becomes https://<service>.onrender.com
```

### 12.1 Demo accounts (password for all: `Demo@12345` — demo only)
| Email | Role |
|---|---|
| `admin@gymos.test` | platform_admin |
| `owner.ironforge@…`, `desk.ironforge@…` (also `pulse`, `titan`, `zenith`, `atlas`) | owner / desk of that gym (all `@gymos.test`) |
| `member1@gymos.test` (IronForge), `member2@gymos.test` (Pulse Arena), `member3@gymos.test` (Titan) | members, each linked to a seeded member row (script sets that row's email, then creates the user so the trigger links it; plus gives each some workouts/meals) |

Slug ↔ short name: `ironforge-kukatpally`=ironforge, `pulse-arena-madhapur`=pulse, `titan-gachibowli`=titan, `zenith-banjara`=zenith, `atlas-kondapur`=atlas.

### Render
- `render.yaml` provided (Node web service, `npm ci && npm run build`, `npm run start`, health check `/api/health`). Add the 4 env vars in the dashboard.
- Free instances sleep after inactivity (slow first request): use a paid instance for demos/pilots.
- HTTPS is automatic — required for camera → URL flow and geolocation.
- Test the QR on a **real phone** against the Render URL before the demo (generate poster *after* `NEXT_PUBLIC_APP_URL` is final).

---

## 13. Testing plan

1. **DB** (done): `supabase/tests/rls_local_test.sql` against local Postgres (stubbed `auth`) — isolation, role limits, QR sequence, privacy, shift flow, anon denial. Re-run if SQL changes.
2. **Unit** (Vitest): `format.ts` (₹, IST dates, phone), `streaks.ts`, `badges.ts`, `errors.ts`, `next` redirect sanitizer, e1RM/PR logic, renewal date preview.
3. **E2E** (Playwright, against demo data): (a) desk adds member + records plan; (b) member signs up with same email → sees pass; (c) QR check-in ok/already/expired/bad key; (d) shift flow across two gyms; (e) owner A cannot open `/gym/<B>`; (f) desk cannot open `/gym/<A>/audit|plans|staff|settings`; (g) member cannot reach `/gym/*`.
4. **Manual**: phone camera scan on Render URL, light/dark, 360 px width, keyboard-only navigation, Lighthouse ≥ 90 perf/a11y on `/app` and dashboard.

---

## 14. Build order (24-hour plan)

| Hours | Deliverable | Gate |
|---|---|---|
| 0–2 | Supabase project, run SQL, scaffold Next.js, env, Supabase clients, middleware, design tokens, shell layouts | `npm run build` passes; login works |
| 2–4 | `getAuthContext`, role redirects, guards, seed-users script, admin overview | demo logins land in right areas |
| 4–9 | Staff: dashboard, members list/new/detail, record/void/remove/restore, plans, renewals, checkins | desk workflow demo works end-to-end |
| 9–13 | QR landing + poster + lobby, member Home/Gym, shift flow (member + staff) | real-phone QR check-in works |
| 13–17 | Member workouts, diet, progress, badges | logging flows polished |
| 17–20 | Owner pages (staff, audit, settings, announcements), admin gym creation | permissions matrix verified |
| 20–23 | Polish (empty/loading/error states, a11y, dark/light, mobile), e2e tests | checklist in master prompt ≥ 100 % |
| 23–24 | Deploy to Render, phone test, demo rehearsal, fix list | live URL |

---

## 15. Future roadmap & where data should live

**Features after MVP:** Razorpay/UPI collection, WhatsApp Business reminders, rotating HMAC QR on lobby screen, trainer role + assigned clients, classes & booking, progress photos (Storage), AI weekly summary (non-medical, consented), CSV import, multi-branch gyms, data export/delete for members (DPDP).

**Data stack evolution**
| Stage | Trigger | Move |
|---|---|---|
| 1. Now | 5 gyms, ~40 k check-ins/month | Supabase (Singapore) + Render (Singapore) |
| 2. Pilot growth | 20–50 gyms, need PITR backups / more compute | Supabase Pro (daily backups, PITR add-on, bigger instance), read replica if dashboards slow |
| 3. India data residency / scale | Enterprise customers, ≥100 gyms | **AWS Mumbai (ap-south-1)**: RDS/Aurora PostgreSQL + S3 (photos, exports) + SQS/EventBridge (reminders) + CloudWatch; app on ECS/App Runner. Migration = `pg_dump`/logical replication + env change, because we stay on plain Postgres + SQL migrations. |
| 4. Analytics | Heavy reporting | Partition `checkins` by month; stream to S3 → Athena/ClickHouse/BigQuery |
| Azure | Only if a customer/credits require it | Azure Database for PostgreSQL + Blob |

**Avoid lock-in now:** keep business rules in SQL/RPC + Next.js (not Supabase-only features), keep migrations in git, wrap any file storage behind one interface, never expose Supabase-specific types to UI components (use `lib/data` layer).
