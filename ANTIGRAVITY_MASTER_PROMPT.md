# ANTIGRAVITY MASTER PROMPT — Build GymOS (complete frontend + app wiring)

> **How to use:** Open the `gymos/` folder as the workspace in Antigravity. Paste **everything below the line** into the agent as one message. Use the strongest model available, "Planning" mode, and let it run phase by phase. Give it the Supabase URL/keys in `.env.local` before Phase 1 (see README).

---

## 0. YOUR ROLE & MISSION

You are a senior full-stack engineer and product designer. Build **GymOS**, a production-quality multi-gym management platform, **completely**, in this workspace. The backend (Supabase Postgres schema, RLS policies, RPC functions, seeds) is **already written and tested**. Your job is the **entire Next.js application**: every screen, with excellent UI/UX, wired to the real database, secure, responsive, and deployable on Render.

There is a hard deadline (~24 h from now) so **work autonomously and decisively**. Do not ask me questions. When something is ambiguous, choose the most sensible option, implement it, and record it in `docs/DECISIONS.md` (one line each). Do not stop after a phase to ask for approval — continue until everything in §16 *Definition of Done* is satisfied.

### Read these first (they are the source of truth)
1. `docs/SYSTEM_DESIGN.md` — architecture, routes, data contracts, flows, security, analytics definitions. **Follow it exactly.**
2. `supabase/migrations/0001_schema.sql` — tables, RLS, RPCs. **Do not change the schema** unless you find a real bug; if you must, add a new migration file `0003_*.sql` (never edit applied ones) and note it in `docs/DECISIONS.md`.
3. `supabase/migrations/0002_seed_catalog.sql` and `supabase/seed_demo.sql` — data you will see.

### Non-negotiable rules
1. **Never** put the service-role key in client code or `NEXT_PUBLIC_*`. It is used **only** in `src/lib/supabase/admin.ts` (`import 'server-only'`) after an explicit authorization check.
2. All reads/writes use the **logged-in user's** Supabase session (RLS applies). State-changing business actions use the **RPCs** listed in the design doc — never write directly to `subscriptions`, `checkins`, `shift_requests`, `audit_events`.
3. Money is integer **paise** in the DB; show as `₹12,000` using `en-IN`. Dates/times are shown in **Asia/Kolkata**.
4. Every page/section needs **loading (skeleton)**, **empty**, and **error** states. No dead buttons, no lorem ipsum, no `console.log` left behind, no TypeScript `any` without a comment.
5. Staff UI visibility must match permissions (owner vs desk) — but remember the DB is the real enforcement.
6. Accessibility: WCAG AA contrast, visible focus rings, labels on inputs, 44 px minimum touch targets on the member app, keyboard-navigable dialogs/menus, `prefers-reduced-motion` respected.
7. Do not invent features outside this document except small polish. Do not add a payment gateway.
8. Keep the repo clean: ESLint + Prettier + `tsc --noEmit` must pass.

---

## 1. WORKING PLAN (execute in order; commit mentally at each gate)

Create a task list from these phases and tick them off. After each phase run: `npm run lint && npx tsc --noEmit && npm run build`. Fix before moving on.

- **Phase 1 — Foundation:** scaffold, dependencies, env, Supabase clients, middleware, design tokens, app shells, auth pages, `getAuthContext`, guards, role redirects, `/api/health`, `render.yaml` check, `scripts/seed-users.ts`.
- **Phase 2 — Staff core:** dashboard, members (list/new/detail with record-subscription, void, remove, restore, manual check-in, edit), renewals, check-ins, plans.
- **Phase 3 — QR & member app:** QR landing `/g/[slug]/checkin`, QR poster, lobby screen, member Home, Gym page.
- **Phase 4 — Shifting:** member `/app/shift`, staff `/shifts`, all states.
- **Phase 5 — Member tracking:** workouts, diet, progress (charts, PRs, badges), profile.
- **Phase 6 — Owner & admin:** staff management, audit log, settings (geofence), announcements, admin overview + create-gym wizard.
- **Phase 7 — Polish & tests:** command palette, empty/loading/error states audit, a11y pass, dark/light, mobile pass (360 px), unit tests, Playwright e2e, README update.
- **Phase 8 — Verify:** run the full checklist in §16 in a real browser (use the browser tool: screenshot each key screen at 390 px and 1440 px, both themes) and fix everything you find.

---

## 2. TECH STACK (fixed — see design doc §2)

Next.js (latest stable, App Router, TypeScript strict) · Tailwind CSS · shadcn/ui · `lucide-react` · `@supabase/ssr` + `@supabase/supabase-js` · `zod` + `react-hook-form` + `@hookform/resolvers` · `recharts` · `qrcode` · `sonner` · `next-themes` · `date-fns` + `date-fns-tz` · `motion` · shadcn `Command` (cmdk) · `use-debounce` · Vitest · Playwright · `tsx` (for scripts).

Scripts in `package.json`: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `seed:users`.

Types: if the Supabase CLI is available generate `src/types/database.ts` from the schema; otherwise hand-write precise TypeScript types for every table/view/RPC. All data access goes through typed functions in `src/lib/data/*` (components never call `supabase` directly).

---

## 3. DESIGN SYSTEM — "IRON & EMBER"

A confident, athletic, premium look — **not** a generic SaaS template. Dark-first, high contrast, condensed uppercase display type, electric-lime accent, big numbers.

### 3.1 Tokens (put in `globals.css` as CSS variables; map into Tailwind theme)

```css
:root {                      /* LIGHT */
  --bg:#F5F4EF; --surface:#FFFFFF; --surface-2:#EFEDE6; --border:#DAD7CD;
  --text:#14161A; --muted:#5E636D;
  --accent:#4D6A00; --accent-contrast:#FFFFFF; --accent-soft:#E6F0C2;
  --ember:#C2410C; --ember-soft:#FDE6DA;
  --success:#0E8F5A; --success-soft:#D6F2E4;
  --danger:#C62839; --danger-soft:#FBDADD;
  --info:#1F6FD1;   --info-soft:#DCEAFB;
  --ring:#4D6A00; --radius:14px;
}
.dark {                      /* DARK (default) */
  --bg:#0B0C0E; --surface:#121418; --surface-2:#1A1D23; --border:#262A32;
  --text:#F2F0EA; --muted:#8B909A;
  --accent:#C8F031; --accent-contrast:#0B0C0E; --accent-soft:#25300A;
  --ember:#FF6B35; --ember-soft:#3A1E12;
  --success:#3DDC97; --success-soft:#0F2E22;
  --danger:#FF4D5E;  --danger-soft:#3A1519;
  --info:#5AA9FF;    --info-soft:#12263F;
  --ring:#C8F031;
}
```
Default theme = dark, with a toggle (system/light/dark) in the user menu. Verify contrast for text-on-accent and muted text in both themes; adjust within the same hue if any pair fails AA.

### 3.2 Typography (`next/font/google`)
- Display / headings / big KPI labels: **Barlow Condensed** 600–700, uppercase, letter-spacing .02em.
- Body/UI: **Inter** (400/500/600).
- Numbers in KPIs, tables, timers: **JetBrains Mono** with `font-variant-numeric: tabular-nums`.
- Scale: 12 / 14 / 16 / 20 / 28 / 40 / 64 (hero numbers). Line-height 1.45 body.

### 3.3 Shape, depth, motion
- Cards: `--surface`, 1 px `--border`, radius 14, no heavy shadows (dark) / soft 1-layer shadow (light). Controls radius 10. Pills fully rounded.
- Signature details (use sparingly, they make it feel unique): a subtle **diagonal hatch / "gym floor grid"** background on hero cards; **ticket-stub** styling (notched edge + dashed divider + barcode strip) on the **Member Pass**; **streak flame** that gently pulses; thin **lime progress rings**.
- Motion: 150–250 ms ease-out. KPI count-up on first view, success ring draw on check-in, list items fade/slide 8 px, sheet/dialog scale-in. Disable all for `prefers-reduced-motion`.
- Icons: lucide only, 1.75 stroke.

### 3.4 Status colors (single source: `components/shared/StatusBadge.tsx`)
`active`→success · `expiring`→ember · `expired`/`no_plan`→danger · `pending`→info · `removed`/`shifted_out`→muted. Always icon + text, never color alone.

### 3.5 Copy tone
Short, direct, encouraging for members ("Nice one. Day 12 🔥"), neutral/efficient for staff. Indian context: ₹, `en-IN`, 10-digit mobile, WhatsApp.

---

## 4. APP SHELLS

### 4.1 Staff shell (`/gym/[slug]/*`, `/admin/*`) — desktop-first, responsive
- **Left sidebar** (collapsible to icons; becomes a slide-over drawer on < 1024 px): Dashboard, Members, Renewals, Check-ins, Shifts (with pending-count badge), Announcements, QR & Lobby; **owner-only group**: Plans, Staff, Audit log, Settings. Show only what the role may access.
- **Top bar:** gym switcher (if staff of several gyms / admin), global **search & command palette (⌘K / Ctrl-K)** — search members by name/phone (debounced, `ilike`, top 8) and jump to pages/actions ("Add member", "Open QR poster"), notifications dot for pending shifts, theme toggle, user menu (name, role chip, mode switcher "Member view", change password, sign out).
- Page header pattern: title (display font), description, primary action on the right, breadcrumb on detail pages.
- Content max-width 1280, 24 px gutters (16 on mobile).

### 4.2 Member shell (`/app/*`) — mobile-first
- Max width 480 px centered on desktop with a phone-like column; full-bleed on mobile.
- **Bottom tab bar** (5): Home, Workouts, Diet, Progress, Gym. Profile via avatar in the top bar. Safe-area padding. Active tab = accent underline + filled icon.
- Sticky top bar: gym name chip + avatar. Pull-to-refresh not required.
- Installable **PWA**: `app/manifest.ts` (name GymOS, theme color, standalone, icons generated simply — lime dumbbell/“G” mark in an SVG→PNG), apple-touch icon, no offline caching of private data.

### 4.3 Auth pages
Split layout on desktop: left brand panel (hatch pattern, big condensed headline "TRAIN. TRACK. REPEAT.", 3 feature bullets), right form card. Mobile: form only with logo. Pages: Login, Sign-up (member only: full name, email, password, phone optional, consent checkbox: *"I agree to the Terms & Privacy Policy. My workout and diet data stays private to me."* with simple `/terms` and `/privacy` placeholder pages containing sensible draft text), Forgot password, Change password (also forced when `user_metadata.must_change_password`). Show/hide password, inline validation, loading state, clear error copy. After login: `rpc('link_my_memberships')`, then role redirect (design doc §4) honoring a sanitized `next`.

---

## 5. SCREEN SPECIFICATIONS

> Follow routes/data in design doc §5. For every list: server-side pagination via URL search params (`?q=&state=&page=&sort=`), debounced search, skeletons, empty state with illustration (simple inline SVG) + CTA.

### 5.1 QR check-in landing — `/g/[slug]/checkin?k=…` (the hero; make it magical)
Full-screen, mobile-first, no app chrome. States per design doc §8.1 (`ok | already | expired | pending_activation | not_member | bad_key | gym_not_found | location_required | too_far | unauthenticated`).
- **Loading:** pulsing gym logo mark + "Checking you in at {Gym}…".
- **Success (`ok`):** big lime ring that draws itself, check icon pops, haptic `navigator.vibrate?.(30)`; heading "WELCOME, {FIRST NAME}"; row of 3 mini-stats: **Streak** (flame + number, animate +1), **Days left** on plan, **In gym now** (crowd); buttons: primary **Log today's workout** → `/app/workouts/new?from=checkin`, secondary **Done** → `/app`.
- **already:** calm confirmation with same stats, no confetti.
- **expired / pending_activation / not_member / bad_key / too_far / location_required:** each with an icon, a clear one-line reason, what to do next, and (where useful) the gym phone as `tel:` link and a **Try again** button. Never show raw status codes.
- Geolocation: only requested if the gym enforces geofence (read `gyms.geofence_enforced`); handle denied/timeout gracefully.
- Unauthenticated → `/login?next=<encoded path+query>` and return.
- Throttle repeated submits; disable button while pending; idempotent by design.

### 5.2 Member Home — `/app`
Top-to-bottom:
1. Greeting ("Good morning, Priya") + date. 
2. **Member Pass** (ticket-stub card): gym name + city, member name, plan name, valid-till date, **days-left ring**, status badge; barcode-style strip decoration; if status `expiring` an ember banner "Expires in N days — renew at the desk"; if `expired` a danger banner; if `pending` an info banner explaining activation.
3. **Streak card:** flame, current streak, longest streak, this-week dots (Mon–Sun, filled if checked in, today ringed). Hint "Scan the QR at the gym to check in" with a small how-to sheet.
4. **Today** (2 cols): calories ring (consumed/target) and water glass (ml/target) — tap to open diet.
5. Quick actions (big buttons): Log workout · Add meal · Log weight.
6. **Gym live:** crowd meter bar "18 in the gym · Quiet/Moderate/Busy" (thresholds: <35% / <70% / ≥70% of capacity).
7. Latest announcement(s) from the gym.
8. Footer link "Moving to another gym? Request a shift".
If the user has no membership at all: friendly empty state explaining "Ask your gym desk to add your email ({email}) — it links automatically."

### 5.3 Member Gym — `/app/gym`
Gym card (address, phone `tel:`, map link `https://maps.google.com/?q=lat,lng`), plan & subscription history list (plan, dates, ₹ amount, mode, Void flag shown as "Cancelled"), attendance calendar (month grid, filled days, month switcher), announcements feed, crowd meter.

### 5.4 Workouts — `/app/workouts`, `/new`, `/[id]`
- **List:** grouped by week; each card: title/muscle chips, date, exercises count, total volume (kg), duration. FAB "+ Log workout". Empty state CTA.
- **New:** step-free single page: date (default today), title (auto-suggest from muscle groups), muscle-group chips + quick presets (**Push / Pull / Legs / Upper / Lower / Full body / Cardio**), exercise combobox (search global + my custom, "Create 'xyz'" inline, grouped by muscle), each exercise is a card with a sets table (Set #, kg, reps, ✓) — **Add set**, **Copy previous set**, remove set; faint hint "Last time: 8 × 60 kg"; optional rest/duration timer (start/stop → fills duration); notes. Sticky bottom **Save workout**. On save: compute PRs (heaviest weight and best estimated 1RM `w*(1+reps/30)` per exercise vs history) → celebratory sheet listing 🏆 PRs and total volume → go to detail. Atomic-ish save (see design doc §8.6). Prefill via "Repeat last workout" button.
- **Detail:** summary header (volume, sets, duration, PR badges), exercises with sets, edit notes, delete (confirm).

### 5.5 Diet — `/app/diet`
Date navigator (‹ Today ›, calendar popover). Top: big calorie ring + three macro bars (P/C/F vs targets). Meal sections (Breakfast, Lunch, Dinner, Snacks) each with items (name, qty, kcal, macros), swipe/button delete, **+ Add**. Add-food sheet: search catalog (global + my custom), result rows with serving + kcal, qty stepper (0.5 steps) with live macro preview, **Quick add** tab (name + calories + optional macros), **Create custom food** tab. **Water** card: glass visual filling, +250 / +500 buttons, undo. **Targets** sheet: calories, P/C/F, water; optional helper "Estimate from my profile" using Mifflin-St Jeor (needs weight, height, age, sex, activity, goal) — label clearly as an estimate, not medical advice. Weekly bar chart (kcal vs target line). Disclaimer line in footer.

### 5.6 Progress — `/app/progress`
Tabs: **Body** (weight line chart 30/90/365 d, add weight with date, optional body-fat %), **Consistency** (12-week calendar heatmap from check-ins, total visits, visits last 30 d), **Strength** (select exercise → max weight over time line chart + PR list), **Badges** (grid; locked ones greyed with progress). Badges (compute in `lib/badges.ts` from `my_stats`, check-ins, workouts): First Check-in · 7-day streak · 30-day streak · 50 visits · 100 visits · Early Bird (10 check-ins before 07:00 IST) · Night Owl (10 after 20:00) · Iron Regular (≥ 12 visits in 30 d) · First PR.

### 5.7 Shift — `/app/shift`
- Current gym summary card.
- If a request exists: **status timeline** (Requested → Approved by {gym} → Activated at {gym}) with timestamps and the desk's note; **Cancel request** while pending.
- Otherwise: gym picker (cards: name, city, address, crowd now, capacity), selecting one opens a sheet with reason textarea (optional, 300 chars) and a clear summary of consequences ("Your current membership will close once {gym} approves. Your workout and diet history stays with you.") → **Send request**.
- States for history of previous requests.

### 5.8 Profile — `/app/profile`
Avatar (initials), full name, phone, DOB, gender, height, fitness goal, diet targets link, theme, change password, sign out, "Download my data" (JSON export of own rows — simple client download) and "Delete my account" (explain it is requested via the gym/admin; show disabled with tooltip — roadmap).

---

### 5.9 Staff Dashboard — `/gym/[slug]`
Fetch `gym_dashboard`, `gym_peak_hours`, `gym_at_risk` in parallel. Layout (desktop 12-col grid):
- **KPI row (6 cards, count-up):** Active members · Check-ins today (with small delta vs same weekday average if available) · In gym now (+ capacity bar & Quiet/Moderate/Busy chip) · Expiring in 7 days (links to `/renewals?window=7`) · Pending activation (links to `/shifts`) · Retention 30 d (%).
- **Row 2:** Area chart "Check-ins — last 30 days" (lime line/gradient) • Card "Member movement (30 d)": New · Shifted in · Shifted out · Removed with small stacked bar.
- **Row 3:** **Peak-hours heatmap** (7 days × 05:00–22:00, color intensity scale, tooltip with visits; week starting Monday) • **Churn reasons** horizontal bar chart (90 d).
- **Row 4:** **Renewals due** list (next 7 days: name, plan, ends on, days left chip, **WhatsApp** button, **Renew** button) • **At-risk members** list (no visit ≥ 14 d: name, days since last visit / "Never", WhatsApp button with prefilled message "Hi {first}, we miss you at {gym}! 💪") • **Live check-in feed** (latest 15, polls every 20 s, relative times, method chip QR/Desk).
- Quick actions bar: **Add member**, **Record payment** (opens member search then dialog), **Open QR poster**.
Owner sees an "Owner insights" ribbon (plans mix not required — keep scope tight).

### 5.10 Members list — `/gym/[slug]/members`
Table (desktop) / cards (mobile): avatar initials, name, phone (click to call), plan, **status badge**, ends on, last check-in (relative), visits 30 d optional. Filters: status chips (All · Active · Expiring · Expired · Pending · Removed · Shifted out), search (name/phone/email), sort (name, ends soon, joined, last visit). Row click → detail. Bulk: none. **Export CSV** (current filter, server action, owner & desk). Primary button **Add member**. Pagination 25/page.

### 5.11 Add member — `/members/new`
Two-step wizard in one page: (1) Details (name*, phone* validated `^[6-9]\d{9}$`, email, emergency contact, notes, joined on) — duplicate phone shows inline error mapped from DB; (2) **Subscription (optional, recommended)**: plan cards, start date (default today), amount (default plan price in ₹, editable), payment mode segmented control (Cash/UPI/Card/Bank/Other), note; live summary "Valid 2 Dec 2026 → 31 Dec 2026 · ₹1,200". Buttons: Save member / Save & record payment. Success → member detail with toast; mention "They'll be linked automatically when they sign up with {email}".

### 5.12 Member detail — `/members/[id]`
Header: initials avatar, name, status badge, phone/email actions (call, WhatsApp, email), joined date. Right-side action menu: **Record subscription** (primary), **Manual check-in**, **Edit**, **Remove** (destructive, in a menu), **Restore** (if removed/shifted_out). Tabs:
- **Overview:** current plan card (plan, start–end, days left ring), key stats (visits 30 d, last visit, total visits), emergency contact, notes (inline edit), "Linked to app account ✓ / Not signed up yet" chip with copyable invite text ("Sign up at {APP_URL} using {email}").
- **Subscriptions:** timeline newest first: plan, dates, ₹, mode, recorded by (from audit `actor_name` if available else hide), note, **Void** button (dialog with required reason); voided entries struck through with reason.
- **Attendance:** month calendar + list of last 30 check-ins (time, method).
- **Activity:** audit events for this member (from `audit_events` filtered by `meta->>'member_id'` or entity_id) — owner only (RLS).
**Record subscription dialog:** plan select, start date (default = day after current end if running, else today — mirror server logic), amount (₹, editable), mode, note; shows computed end date; confirm → `record_subscription`. **Remove dialog:** reason select + optional text (required) → `remove_member`; explain that history is kept.

### 5.13 Renewals — `/renewals`
Tabs by window: **Next 7 d · 15 d · 30 d · Recently expired (30 d)**. Table with plan, ends on, days left chip, phone, **WhatsApp reminder** button (prefilled text with name, gym, end date), **Renew** (opens dialog). Summary strip: count + ₹ potential (sum of their last plan price).

### 5.14 Check-ins — `/checkins`
Date picker (default today), summary (total, peak hour), searchable list (time, name, plan, method). **Manual check-in** search box (autocomplete members) → `desk_checkin` with result toasts (ok/already/expired/not_active). Auto-refresh every 20 s for today.

### 5.15 Shifts — `/shifts`
Tabs with count badges:
- **Outgoing requests** (members of *this* gym asking to leave): card per request: member, destination gym, reason, requested time → **Approve** (optional note) / **Reject** (note). 
- **Incoming** (pending activation here): member, from gym, approved on → **Record subscription** (opens the same dialog).
- **History:** all decided/completed with outcome chips.
Empty states for each.

### 5.16 QR & Lobby — `/qr`, `/lobby`
- **QR page:** preview of **A4 poster** — gym name (display font), "SCAN TO CHECK IN", large QR (SVG via `qrcode`, error-correction H, encodes `${NEXT_PUBLIC_APP_URL}/g/${slug}/checkin?k=${key}`), 3-step instructions ("1 Scan · 2 Log in · 3 You're in"), small URL text. Buttons: **Print poster** (print stylesheet isolates the poster, A4), **Download PNG**, **Copy link**, **Rotate QR key** (owner only; confirm dialog warning that printed posters stop working; calls `rotate_checkin_key`).
- **Lobby (`/lobby`):** full-screen, no sidebar, dark; left: big QR + "SCAN TO CHECK IN"; center: crowd meter gauge with count; right: "Just checked in" ticker (first name + streak flame, animates in; polls 10 s) and rotating announcements; clock; fullscreen button.

### 5.17 Plans (owner) — `/plans`
Cards/table: name, duration (days with human label: 30 = 1 month…), price ₹, active toggle, count of active subscribers. Create/edit dialog (zod: name 2–40, days 1–1100, price ≥ 0). Deactivate instead of delete (historical subs keep snapshots).

### 5.18 Staff (owner) — `/staff`
Table from `gym_staff_list`: name, email, role chip. **Add executive**: name, email, auto-generated temp password (shown once with copy button, strong random) → server action (service role) per design doc §8.9. **Remove executive** (confirm; deletes only the `staff_roles` row via owner policy). Owner rows cannot be removed here.

### 5.19 Audit log (owner) — `/audit`
Table: time (IST), actor (`meta.actor_name`), action (human label + icon), subject summary (from meta/entity), details expander (JSON pretty, redacted of ids where possible). Filters: action type, date range, search. Pagination 50. Read-only.

### 5.20 Settings (owner) — `/settings`
Sections: Gym profile (name, address, phone, city); Capacity; **Check-in security**: geofence toggle, radius slider (30–2000 m), lat/lng fields with **"Use my current location"** button; explanation text; **Danger zone** none. Save with optimistic toast.

### 5.21 Announcements — `/announcements`
List + create/edit/delete (title ≤ 80, body ≤ 500). Preview as the member would see it.

### 5.22 Platform admin — `/admin`, `/admin/gyms/new`, `/admin/gyms/[id]`
- **Overview:** KPI cards (gyms, total active members, check-ins today, shifted 30 d) + comparison table from `platform_overview` (sortable) + bar chart "Check-ins last 30 d by gym". Row → gym detail.
- **Create gym wizard (3 steps):** Gym (name, slug auto from name — validate `^[a-z0-9-]{3,40}$`, city, address, phone, capacity) → Owner account (name, email, temp password generated) → Default plans (editable list) → Review → create → show credentials once + links to open the gym/print poster.
- **Gym detail:** stats, staff list, active toggle, quick links (open as staff).
Admin can open any `/gym/[slug]` (DB allows); show a persistent "Platform admin view" banner there.

---

## 6. COMPONENT LIBRARY (build once, reuse)

`AppShell`, `Sidebar`, `Topbar`, `CommandPalette`, `UserMenu`, `ThemeToggle`, `PageHeader`, `StatCard` (count-up), `StatusBadge`, `Avatar` (initials, deterministic color), `DataTable` (responsive → cards), `Pagination`, `SearchInput` (debounced, URL-synced), `FilterChips`, `EmptyState`, `ErrorState` (with retry), `Skeletons`, `ConfirmDialog`, `ReasonDialog`, `MoneyInput` (₹ ↔ paise), `PhoneInput`, `DateField` (IST), `PlanPicker`, `PaymentModeSegmented`, `RecordSubscriptionDialog`, `MemberSearchCombobox`, `Heatmap7x24`, `AreaChartCard`, `BarChartCard`, `Ring` (SVG progress), `Gauge`, `Flame`, `PassCard`, `CrowdMeter`, `Timeline`, `CopyButton`, `WhatsAppButton`, `QrPoster`, `MuscleChips`, `ExercisePicker`, `SetsTable`, `FoodSearchSheet`, `WaterGlass`, `BadgeGrid`.

Utilities: `lib/format.ts` (`formatINR(paise)`, `formatDateIST`, `formatRelative`, `formatPhone`, `daysLeft`), `lib/whatsapp.ts` (`waLink(phone,text)` → `https://wa.me/91<10 digits>?text=…`), `lib/streaks.ts`, `lib/badges.ts`, `lib/errors.ts` (`toUserMessage`), `lib/safe-redirect.ts`.

---

## 7. DATA & ACTIONS LAYER

- `src/lib/data/*.ts` — read functions (server-only) returning typed results, e.g. `getGymBySlug`, `getDashboard`, `listMembers(params)`, `getMember(id)`, `listSubscriptions`, `listCheckins`, `listShiftRequests`, `listPlans`, `listAudit`, `getMyOverview`, `getMyStats`, `listWorkouts`, `getDiaryDay`, `searchFoods`, … Parallelize independent calls with `Promise.all`. Select only needed columns.
- `src/lib/actions/*.ts` — `'use server'` actions: validate with zod → `getAuthContext()` → call RPC/insert → map errors via `toUserMessage` → `revalidatePath`. Return `{ ok: true, data } | { ok: false, error }` (no thrown errors to the UI).
- Service-role actions live in `lib/actions/admin-users.ts` and **must first verify** (using the user's client) that the caller is platform admin or owner of the target gym.
- Rate-limit helper `lib/rate-limit.ts` (in-memory token bucket keyed by user id/IP) applied to login, sign-up and `checkin` actions.
- `middleware.ts`: refresh session; redirect unauthenticated users hitting `/app`, `/gym`, `/admin` to login with `next`; never block `/g/*/checkin` (the page itself handles auth to preserve `next`).
- Security headers in `next.config.ts` (CSP allowing self + Supabase URL + `data:` images; frame-ancestors none; nosniff; referrer policy; permissions-policy allowing `geolocation=(self)`).

---

## 8. `scripts/seed-users.ts` (run with `npm run seed:users`)

Using the service-role client, **idempotently** create (email_confirm true, password `Demo@12345`, `user_metadata.full_name`) the accounts in design doc §12.1 and assign roles:
- `admin@gymos.test` → `staff_roles(role='platform_admin', gym_id null)`.
- For each short name ∈ {ironforge, pulse, titan, zenith, atlas}: `owner.<short>@gymos.test` → `gym_owner`, `desk.<short>@gymos.test` → `gym_desk` of the gym whose slug starts with that short name.
- `member1@gymos.test` (IronForge), `member2@gymos.test` (Pulse), `member3@gymos.test` (Titan): pick one **active** seeded member row (state active, `user_id is null`, with a currently valid subscription) in that gym, set its `email` to the demo email **before** creating the auth user so the trigger links it; if the user already exists, just ensure linkage. Then insert a few realistic workout sessions/sets, meals, a diet target, water and weight logs (service role) for these three users so the member app isn't empty (use the catalog exercises/foods).
Print a neat table of credentials at the end. Refuse to run if `NODE_ENV=production` unless `--force`.

---

## 9. PERFORMANCE & UX QUALITY BARS

- Dashboard and Home render useful content < 1.5 s on the demo data (parallel queries, no N+1).
- Use `loading.tsx` skeletons per route segment; streaming where helpful (`Suspense`).
- Optimistic UI for water +, meal delete, announcements toggle; pessimistic for money/removal.
- Forms: disabled-while-submitting, inline errors, preserve input on failure, `autoComplete` attributes, `inputMode="numeric"` on phone/amount.
- No layout shift (fixed-height skeletons), images optimized (`next/image`), fonts `display: swap`.
- Responsive checkpoints: 360, 390, 768, 1024, 1440. No horizontal scroll at 360 px.
- Every destructive action uses a confirm dialog with explicit verb ("Remove member", "Void payment").

---

## 10. TESTS

- **Unit (Vitest):** `format.ts`, `streaks.ts`, `badges.ts`, `errors.ts`, `safe-redirect.ts`, `whatsapp.ts`, renewal-date preview, e1RM/PR logic, zod schemas.
- **E2E (Playwright)** against the demo data (use accounts from §8): (a) desk adds a member + records a plan; (b) member signs up with that email and sees the pass; (c) QR check-in states ok → already; expired member → expired; wrong key → bad_key; (d) full shift flow across two gyms (member requests → old desk approves → new desk activates → member can check in at new gym only); (e) owner of gym A cannot open `/gym/<B-slug>`; (f) desk cannot open owner-only pages; (g) member cannot open `/gym/*` or `/admin`; (h) unauthenticated QR visit returns to the QR page after login.
- Provide `npm run test` and `npm run test:e2e`; document how to run in README.

---

## 11. DEPLOYMENT FILES

`render.yaml` and `.env.example` already exist — keep them accurate. Ensure `next start` works under Render (`PORT` honored), `/api/health` returns `{ok:true}` with 200 and does **not** hit the DB. Update `README.md` with: Supabase steps, env vars, seed steps, run/test commands, Render deploy steps, and a "Demo script" (see §15).

---

## 12. ACCESSIBILITY CHECKLIST (verify in Phase 8)

Skip-to-content link; landmarks (`header/nav/main`); logical heading order; every icon-only button has `aria-label`; form fields linked to labels and errors (`aria-describedby`); dialogs trap focus and restore it; color never the only signal; tables have headers/scope; charts have text summaries (`aria-label`/sr-only table) ; contrast AA in both themes; tap targets ≥ 44 px on `/app/*`; reduced-motion respected.

---

## 13. SEO / META

Page titles `"{Page} · GymOS"`; `viewport-fit=cover`; theme-color per theme; `robots: noindex` for everything except the landing page. Landing page `/` (logged-out): hero with headline, 3 feature sections (Gym ERP · QR attendance · Member tracker), mini screenshots drawn with real components, CTA Login / Sign up, footer. Keep it fast and tasteful.

---

## 14. THINGS TO AVOID

Generic purple gradients, default shadcn look without customization, stock-photo hero, emoji overload (use sparingly: 🔥 streak, 🏆 PR), tiny low-contrast gray text, modal-on-modal stacks, hidden primary actions, long forms without sections, tables that overflow on phones, spinners where a skeleton fits, optimistic updates on money/removal, silent failures.

---

## 15. DEMO SCRIPT (make this flow flawless — it is how the project will be shown)

1. Log in as `desk.ironforge@gymos.test` → dashboard with real-looking numbers, heatmap, renewals, at-risk.
2. Add a new member (email `demo.new@gymos.test`) and record a Monthly plan (cash).
3. Open **QR & Lobby** → show the poster and lobby screen.
4. On a phone: sign up as `demo.new@gymos.test` → pass appears → scan QR → success screen with streak.
5. Show expired member scan → "plan expired" state.
6. Member requests shift to Pulse Arena → desk (IronForge) approves → desk (Pulse) activates with a plan → member scans at Pulse.
7. Owner: Plans, Staff, Audit log (shows all of the above with actor names), Settings (geofence).
8. Admin: overview comparing 5 gyms; create a 6th gym via the wizard.
9. Member app: log a workout (PR celebration), log meals, water, see badges and progress charts.

---

## 16. DEFINITION OF DONE (self-audit before you finish — fix gaps, don't just report them)

**Functional**
- [ ] Every route in design doc §5 exists, is role-guarded, and works against real data.
- [ ] QR check-in: all 10 statuses render correct UI; works on a phone over HTTPS; login round-trip preserves the URL.
- [ ] Desk can add/edit/remove/restore members, record/void subscriptions manually, manual check-in, WhatsApp links.
- [ ] Shift flow works end-to-end across two gyms with all states.
- [ ] Member can log workouts (with PRs), meals (catalog/custom/quick), water, weight; sees streaks, badges, charts.
- [ ] Owner: plans, staff (temp password flow), audit, settings (geofence), QR rotate, announcements. Admin: overview + create-gym wizard.
- [ ] `npm run seed:users` creates all demo accounts idempotently.

**Security**
- [ ] No service-role key reachable from the client bundle (grep the `.next` output); `server-only` enforced.
- [ ] Owner A cannot read gym B via URL or API; desk blocked from owner pages; member blocked from staff/admin; verified by e2e.
- [ ] Staff cannot see any member's workouts/diet (there is no UI path; RLS returns nothing).
- [ ] `next` redirect sanitized; CSP/headers set; zod on all actions; rate limits on login/sign-up/check-in.

**Quality**
- [ ] `lint`, `typecheck`, `build`, unit tests, e2e tests all green.
- [ ] Screenshots reviewed at 390 px and 1440 px, dark and light, for: login, QR success, member home, workout new, diet, staff dashboard, members list, member detail, record dialog, shifts, QR poster, lobby, admin overview. No overflow/overlap, no placeholder text.
- [ ] Lighthouse (mobile) ≥ 90 for performance & accessibility on `/app` and a11y ≥ 95 on the dashboard.
- [ ] README + `docs/DECISIONS.md` updated.

### Final report format
When finished, reply with: (1) what was built (bullets by area), (2) how to run locally and deploy to Render, (3) credentials table, (4) a short **known limitations / next steps** list, (5) any deviations from the design doc with reasons. Keep it under 60 lines.

**Begin now with Phase 1. Do not wait for confirmation.**
