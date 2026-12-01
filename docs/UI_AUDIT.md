# UI & UX Audit (Phase 1)

Audited from the Phase 0 baseline (`660f204`) across 375 px (mobile) and 1280 px (desktop) for all 4 roles (`owner`, `manager`, `accountant`, `supervisor`).

## Top 10 Problems

1. **Tap targets under 44 px in shared controls**: `Button` default height is `h-10` (40 px), `sm` is `h-9` (36 px), header sign-out is `h-8` (32 px), `BottomNav` More close button is `h-8 w-8`, `FormDialog` close is `h-8 w-8`, and `LanguageSwitcher` buttons are `< 44 px`.
2. **Flat ungrouped navigation & missing Quick Add**: Desktop `Sidebar` is a flat 14-item list with no section grouping; phone `BottomNav` has no central `+ Quick add` sheet and no `Money` / `Stock` role-tailored slots; no global search (`/` / `Ctrl+K`) exists.
3. **`/calendar` horizontal overflow at 375 px & missing `<h1>`**: The calendar header/grid overflows `375 px` (`scrollWidth > innerWidth`) and `CalendarPage` has no `<h1>` heading.
4. **Long forms lack sticky bottom action bars & draft recovery**: `OrderFormPage` and `ExpenseFormPage` require scrolling to the bottom on phones to reach `Save`; `OrderFormPage` has no section jump links on desktop and no local draft recovery on accidental close.
5. **Tables on phones**: Several screens (`CashbookPage`, `ReportsPage`, `VendorsPage`, `StaffPage`, `ItemsPage`, `EquipmentPage`) rely on horizontal table scrolling instead of a shared `ResponsiveList` (cards on phone, table on desktop).
6. **Inconsistent page headers & missing mobile back/breadcrumbs**: Detail pages (`/orders/:id`, `/dishes/:id`, `/staff/:id`, `/vendors/:id`, `/expenses/new`) build ad-hoc back links with no shared `PageHeader` or desktop breadcrumbs, and returning to lists drops URL filter/search state.
7. **Missing `<h1>` / `<h2>` landmarks on key screens**: `/calendar`, `/expenses/new`, and supervisor `/orders/:id` render `<div>` / `<CardTitle>` instead of semantic `<h1>`/`<h2>` headings.
8. **Dialogs vs bottom sheets on phones**: `ConfirmDialog` and `FormDialog` are centered modals on desktop (`md:items-center`) and `ConfirmDialog` uses `FormDialog`, but some ad-hoc dialogs and payment/settlement flows are cramped at 375 px and lack safe-area bottom padding.
9. **No offline indicator**: When offline, save buttons remain active without explaining why writes cannot sync yet.
10. **Bundle size & lazy loading**: `index-*.js` is `2.09 MB` (`598.7 kB` gzip) because only `ReportsPage` is lazy-loaded; `xlsx`, `recharts`, and feature pages are eagerly bundled.

## Screen-by-Screen Audit (375 px & 1280 px)

| Screen | 375 px (Phone) | 1280 px (Desktop) |
| --- | --- | --- |
| **AppShell / Nav** | Header sign-out & language buttons `< 44 px`; no global search; no offline banner; `BottomNav` lacks `+ Quick add` and role-specific `Money`/`Stock` slots. | Flat 14-item `Sidebar` without groups (Home, Orders, Money, People, Kitchen, Settings); no breadcrumbs on detail pages. |
| **Dashboard (`/`)** | Good quick-action buttons on top for office roles, but "Today's events" are mixed into general "Upcoming events"; supervisor lacks quick links to `/calendar` header. | Clean 2-column grid, but lacks explicit "Today" section above month figures and dues. |
| **Orders List (`/orders`)** | Search + status `<select>` + date inputs stack well, but date inputs are cramped side-by-side and list filters reset on navigating back from detail. | Wide table works well; row actions could use an overflow menu and URL-persisted filters. |
| **Order Detail (`/orders/:id`)** | Summary cards scroll away; 6 tabs can clip/hide off-screen; supervisor view lacks `<h1>`. | Header actions and tabs work; could use sticky summary and tab counts (payments, expenses). |
| **Order Form (`/orders/new`)** | Long single scroll; menu lines are dense; no sticky Save bar; no local draft recovery. | Good layout, but long scroll without a top section-jump list. |
| **Calendar (`/calendar`)** | **Horizontal overflow** (`scrollWidth > innerWidth`); missing `<h1>`; header controls wrap into 3+ rows. | Good Month/Week/Agenda layout; missing `<h1>` page title. |
| **Expenses (`/expenses`, `/expenses/new`)** | `/expenses/new` lacks `<h1>`; category picker is fine, but Save is at bottom of scroll; 3-4 taps from Home. | Clean layout; could use `StickyActionBar` / `FormSection`. |
| **Staff (`/staff`, `/staff/:id`) & Attendance (`/attendance`)** | `/staff` table scrolls horizontally on phone; `/staff/:id` settlement dialog is cramped; `/attendance` rows are good but header controls are `< 44 px`. | Clean desktop tables; `/staff/:id` ledger & settlement work well. |
| **Inventory (`/inventory*`) & Equipment (`/equipment*`)** | Tables on `/inventory/items`, `/inventory/movements`, and `/equipment` scroll horizontally on 375 px; purchase form lacks sticky Save bar. | Clean desktop layout. |
| **Vendors (`/vendors`, `/vendors/:id`) & Dishes (`/dishes*`)** | `/vendors` and `/dishes` tables need phone card layout (`ResponsiveList`); `/vendors/:id` payment dialog needs bottom-sheet ergonomics. | Clean desktop layout. |
| **Cash Book (`/cashbook`) & Reports (`/reports`)** | Wide tables require horizontal scroll at 375 px; Reports lacks sticky first column on wide tables. | Good desktop layout; `ReportsPage` is lazy-loaded, `recharts` loads with it. |
| **Settings (`/settings`) & Login (`/login`)** | Settings tabs scroll horizontally (`< 44 px` height); Business/System forms lack sticky Save. | Clean desktop layout. |

## Phone Task-Path Tap Counts (Baseline from Home `/`)

| Task (on 375 px phone, from `/`) | Baseline Path & Taps | Target |
| --- | --- | --- |
| 1. Create an order | Tap **New Order** on Dashboard (1 tap) | ≤ 2 taps |
| 2. Add a payment to an order | Tap **Orders** in BottomNav (1) → tap order (2) → tap **Payments** tab (3) → tap **Add Payment** (4) | ≤ 4 taps |
| 3. Add an expense | Tap **Add Expense** on Dashboard (1) or **Expenses** in BottomNav (1) → **Add** (2) | ≤ 4 taps |
| 4. Mark attendance | Tap **More** in BottomNav (1) → **Attendance** (2) → tap **Present** (3) *(for supervisor: tap **Mark Attendance** on Home = 1–2 taps)* | ≤ 4 taps |
| 5. Issue stock to an event | Tap **More** (1) → **Inventory** (2) → **Movements** (3) → **Issue Stock** (4) | ≤ 4 taps |
| 6. Settle a staff member | Tap **More** (1) → **Staff** (2) → tap staff member (3) → **Settle** (4) | — |
| 7. Find what a client still owes | Tap **Orders** (1) → type/filter client (2) → read **Due** on row (or Dashboard **Needs attention**) | — |
| 8. Find order by client name or bill # | Tap **Orders** (1) → tap Search box (2) → type query (3) | ≤ 3 taps |

## Prioritised Plan (Phases 2–5)

### Phase 2: Design Foundations (Shared tokens & components)
- **Files**: `src/index.css`, `src/components/ui/button.tsx`, `src/components/common/{PageHeader,StatCard,MoneyText,StatusBadge,EmptyState,ListToolbar,ResponsiveList,FormSection,StickyActionBar,ConfirmDialog}.tsx`.
- **Work**: Calm sunlight-readable light palette (`>= 4.5:1` contrast), `16 px` input base, `tabular-nums`, generous Gujarati/Hindi line-height, `44 px` min touch targets on mobile, `100dvh` + `env(safe-area-inset-bottom)` padding, and all shared components.
- **Risk**: Low — screens keep working unchanged until wired in Phases 3–5.

### Phase 3: Navigation & Global Chrome
- **Files**: `src/components/layout/{AppShell,Sidebar,BottomNav,navConfig,QuickAddSheet,GlobalSearchDialog,OfflineBanner}.tsx`, `src/router.tsx`.
- **Work**: Grouped role-filtered `Sidebar`; 5-slot role-aware `BottomNav` with center `+ Quick add` sheet (including searchable order picker for Add payment); `More` sheet with grouped links + language + sign out; mobile back arrow & desktop breadcrumbs; global search (`/` or `Ctrl+K`); offline banner disabling saves; URL query-string filter persistence on list pages.
- **Risk**: Medium — touching `BottomNav` and `AppShell` affects every screen; verify all routes and role guards with `npm run e2e`.

### Phase 4: Key Flows
- **Files**: `DashboardPage.tsx`, `OrdersListPage.tsx`, `OrderDetailPage.tsx`, `OrderFormPage.tsx`, `ExpenseFormPage.tsx`, `AttendancePage.tsx`, `PaymentFormDialog.tsx`, `src/stores/orderDraft.ts`.
- **Work**: Today-first `DashboardPage`; `OrdersListPage` cards + URL filters + overflow menu; `OrderDetailPage` sticky summary + scrollable tabs with counts; `OrderFormPage` section jump list + phone line cards + sticky Save + Zustand local draft; `ExpenseFormPage` amount-first quick entry; one-hand `AttendancePage` & `PaymentFormDialog`; `inputMode`/`enterKeyHint`/focus-first-invalid on forms.
- **Risk**: High — `OrderFormPage` and `OrderDetailPage` are complex; must preserve all pricing, status, and role rules (`npm test` + `npm run e2e`).

### Phase 5: Remaining Screens, Accessibility, Performance & Final Verification
- **Files**: `StaffPage.tsx`, `StaffDetailPage.tsx`, `VendorsPage.tsx`, `VendorDetailPage.tsx`, `InventoryPage.tsx`, `ItemsPage.tsx`, `PurchasePage.tsx`, `MovementsPage.tsx`, `EquipmentPage.tsx`, `EquipmentDetailPage.tsx`, `CashbookPage.tsx`, `ReportsPage.tsx`, `SettingsPage.tsx`, `CalendarPage.tsx`, `DishesPage.tsx`, `src/router.tsx`.
- **Work**: Apply `PageHeader`, `ResponsiveList`, `EmptyState`, `ListToolbar` to remaining screens; fix `/calendar` 375 px overflow and add `<h1>` to `/calendar`, `/expenses/new`, and supervisor `/orders/:id`; route-level `React.lazy` code splitting + skeletons; capture `e2e/screenshots/after/`; update before/after tap-count table in `docs/UI_AUDIT.md`; run full `REGRESSION_CHECKLIST.md`.
- **Risk**: Low–Medium — route lazy-loading needs Suspense fallback inside `AppShell`.

## Before vs After (Phase 5 Results)

### Phone Task-Path Tap Counts (from Home `/`, 375 px)

| Task | Before (Phase 0) | After (Phase 5) | Target |
| --- | --- | --- | --- |
| 1. Create an order | 1 tap | **1 tap** (Dashboard) or **2 taps** (`+ Quick Add` → New Order) | ≤ 2 taps |
| 2. Add a payment to an order | 4 taps | **3 taps** (`+ Quick Add` → Add Payment → pick order) | ≤ 4 taps |
| 3. Add an expense | 1–2 taps | **1–2 taps** (Dashboard / `+ Quick Add` → Add Expense) | ≤ 4 taps |
| 4. Mark attendance | 3 taps (1–2 sup) | **2 taps** (`+ Quick Add` → Mark Attendance; 1 tap sup BottomNav) | ≤ 4 taps |
| 5. Issue stock to an event | 4 taps | **2 taps** (`+ Quick Add` → Issue Stock) | ≤ 4 taps |
| 6. Settle a staff member | 4 taps | **3 taps** (Global Search `/` or `More` → Staff → member) | — |
| 7. Find what a client still owes | 2 taps | **2 taps** (`Orders` → Search/filter or Global Search) | — |
| 8. Find order by client or bill # | 3 taps | **2 taps** (Header Search → type query) | ≤ 3 taps |

### Initial JS Bundle Size (`npm run build`)

- **Before (Phase 0):** `index-*.js` = `2,091.54 kB` (`598.74 kB` gzip)
- **After (Phase 5):** `index-*.js` = `944.87 kB` (`275.76 kB` gzip) — **54.8% reduction** via route-level `React.lazy` splitting.

