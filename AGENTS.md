# Catering Management System - agent rules

In-house web app for one Gujarat catering business (2-3 users). Tracks orders,
expenses, staff payments and inventory. Zero recurring cost: free tiers only.

## Sources of truth

- `docs/REQUIREMENTS.md` - behaviour, roles, screens, build order.
- `supabase/migrations/0001_schema.sql` - tables, views, RLS, triggers. If the
  doc and the schema disagree about the database, the schema wins.
- Do not change the schema silently. Add a new numbered migration file and
  say what changed and why.

## Naming notes

- `dishes` is the master list (names, default price, default uchak rate,
  recipes). `event_dishes` holds the **order lines** of one event, despite the
  name. Each line keeps its own pricing mode and rate, so changing a master
  dish never changes old orders. A line can link to a master dish (`dish_id`)
  or use free text (`dish_name`), and can be a package such as a thali.
- `event_line_dishes` lists the unpriced dishes inside a per-plate line.
- Do not rename `event_dishes`. In code, name the TypeScript type
  `OrderLine` (or similar) and add a comment pointing to this note.

## Stack

React + Vite + TypeScript, Tailwind + shadcn/ui, TanStack Query (server data),
Zustand (small UI state), React Hook Form + Zod (forms), Supabase (Postgres,
Auth, Storage), vite-plugin-pwa, i18next (en, gu, hi), @react-pdf/renderer,
Recharts, SheetJS. Hosting: Cloudflare Pages or Vercel (free).
No custom backend server. Business logic lives in Postgres views and functions.

## Hard rules

1. **Money is integer paise** (bigint in the DB, number in TS). Never use
   floats for money. Convert to rupees only for display, in `lib/money.ts`
   and `MoneyInput`. Format with Indian digit grouping.
2. **RLS is the security boundary.** Role checks in the UI are only for a
   cleaner interface. Never expose the service role key in the client. Only
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` go in the frontend.
3. **Order status is manual and owner-only.** Show the status control only
   to the owner. Never auto-change status. The database also enforces this.
4. **Ledgers are append-only.** Stock movements and staff ledger rows are
   added, corrected with a new row, or soft-deleted (`deleted_at`). Never
   store a running balance as an editable number.
5. **Use generated types** (`supabase gen types typescript`) in
   `src/types/database.ts`. Do not hand-write table types.
6. **Pricing lines** use the same formula as `calc_line_total` in the schema.
   The UI may preview totals, but the stored `line_total_paise` is generated
   by the database.
7. Supervisors must never see cost, profit, rates or payment data. Use the
   `supervisor_*` and `staff_public` views for them.
8. Do not use `localStorage` for anything except what Supabase Auth and the
   persisted UI preferences (language, sidebar) need.

## Auth (persistent login)

- Create one Supabase client in `src/lib/supabase.ts` with
  `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`.
- The user stays signed in across page reloads, browser restarts and PWA
  launches until they press Sign out.
- Keep an auth store with a status of `loading`, `signedOut` or `signedIn`.
  On startup call `getSession()`, then subscribe to `onAuthStateChange`.
  Route guards must show a splash screen while status is `loading`; never
  redirect to `/login` before the stored session has been checked.
- Load the user's row from `profiles` after sign-in. If `active` is false,
  sign out. Cache the role for the UI only.
- On sign-out, clear the TanStack Query cache and the auth store.
- If the app opens offline with a stored session, let the user in and show
  cached screens; writes wait for the connection (see Offline).

## UI rules

- Mobile first. Bottom navigation on phones, sidebar on desktop. Forms must
  work one-handed with large touch targets.
- Gujarati, Hindi and English strings live in `src/locales/*.json`. No
  hard-coded UI text. Use a font with Gujarati support.
- Dates are DD/MM/YYYY. Currency is INR.
- Quick entry first: expenses and attendance should take under 30 seconds.
- **Never show a raw translation key** (such as `orders.form.selectDish`).
  Every key used in code must exist in `en.json`, `gu.json` and `hi.json`.
  `npm run check:i18n` must pass before any step is finished; it also runs as
  a prebuild step.
- **Never use `<datalist>` or `<input list>`.** Use the shared `Combobox`
  (search, free text with `allowCustom`) for long or free-text pickers, and
  `Select` or chips for 7 or fewer fixed options.
- Database names (dishes, items) are shown with `displayName(row, lang)`.
- Test the production build (`npm run build && npm run preview`) at 375 px and
  1280 px, not only the dev server, before reporting a step as done.

## UI changes must not change behaviour

- Presentation, navigation and layout changes must not alter queries, RPC
  calls, calculations, role rules, migrations or what data a screen shows.
- Never rename or remove a route; keep old paths as redirects.
- Before finishing any UI work run `npm run build`, `npm test`,
  `npm run check:i18n` and `npm run e2e:quick` (the fast suite), and go through
  `docs/REGRESSION_CHECKLIST.md`. Run the full `npm run e2e` only at major
  checkpoints or when asked.
- Reuse the shared components (`PageHeader`, `ResponsiveList`, `FormSection`,
  `StickyActionBar`, `StatusBadge`, `MoneyText`, `Combobox`) instead of
  building one-off versions.
- Form drafts may be kept on the device (persisted store) until saved; this is
  the only allowed use of local storage for form data besides auth and UI
  preferences.

## Offline (later phase)

Queue writes in IndexedDB (Dexie) and sync when online. Do not build this
before the core screens work.

## Working style

- Build in the order in section 14 of the requirements doc, one step at a time.
- After each step: list the files changed, how to run it, and how to check it.
- Ask before adding a new dependency that is not in the stack above.
- Keep components small; one feature folder per module under `src/features/`.
