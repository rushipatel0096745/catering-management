# UI Refresh Baseline (Phase 0)

Recorded on branch `ui-refresh` (tag `before-ui-refresh`, commit `3ad341e`).

## Test & Check Counts

- `npm run check:i18n`: 579 static keys verified across `en`, `gu`, `hi`
- `npm test` (Vitest): 11 test files, 49 tests passing
- `npm run e2e` (Playwright, mocked Supabase): 8 test suites (4 roles × 2 viewports: 375 px and 1280 px), all passing
  - Allowed routes checked per viewport: owner (22), manager (14), accountant (14), supervisor (10) = 60 routes × 2 = 120 screenshots in `e2e/screenshots/before/`
  - Forbidden route checks per viewport: accountant (3), supervisor (6)

## Production Build Size (`npm run build`)

- `dist/index.html`: 1.26 kB (gzip 0.57 kB)
- `dist/assets/index-*.css`: 45.72 kB (gzip 8.72 kB)
- `dist/assets/ReportsPage-*.js`: 52.96 kB (gzip 15.42 kB)
- `dist/assets/react-pdf-*.js`: 1,316.20 kB (gzip 481.22 kB)
- `dist/assets/index-*.js`: 2,091.54 kB (gzip 598.74 kB)
- PWA precache: 15 entries (3828.68 KiB)

## Baseline Issues Flagged During Phase 0

- `/calendar` has horizontal overflow (`scrollWidth > innerWidth`) at 375 px.
- `/calendar`, `/expenses/new`, and supervisor `/orders/:id` lack `<h1>` / `<h2>` headings.
