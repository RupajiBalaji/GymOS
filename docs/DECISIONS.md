# GymOS — Architecture & Implementation Decisions

- **Tailwind v4 CSS-first tokens**: Configured Iron & Ember design tokens as CSS variables in `src/app/globals.css` with `@theme inline` mapping.
- **Frontend-only mock backend (`v2`)**: Replaced Supabase calls with an in-browser mock database (`localStorage['gymos.v1']`) behind `src/lib/api/index.ts` so `npm install && npm run dev` works with zero env vars; Supabase schema/seeds are preserved in `_future/supabase/`.
- **Demo-grade route guards**: Client-side `<RequireRole>` wrappers and mock API permission checks enforce role isolation for the demo; real cryptographic security arrives when Supabase RLS is reconnected.
- **Per-frame sessions for `/demo` studio**: Active session is stored in memory + `window.name` (initialized from `?as=<email>`) so two iframes on `/demo` can hold different users simultaneously while sharing `localStorage['gymos.v1']` via `BroadcastChannel('gymos')`.
- **Same-origin framing & camera permissions**: Set `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`, and `camera=(self)` in `next.config.ts` so `/demo` iframes and `/app/scan` camera QR scanning work cleanly.
- **Demo password hashing**: Passwords in `localStorage` use a salted deterministic hash (`hashDemoPassword`) rather than plaintext.

