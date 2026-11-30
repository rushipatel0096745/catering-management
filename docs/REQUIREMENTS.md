# Catering Management System – Requirements

In-house web app for a Gujarat catering business. Version 0.1 (draft for review).

## 1. Overview

**Purpose:** Track catering orders, expenses, staff payments and inventory in one place, and show the real profit or loss of every event.

**Scope:** Single business, no branches. Used in-house by 2–3 people. No GST invoicing for now; simple bills only.

**Constraints:** Zero recurring cost (free tiers only). Fully responsive on mobile and desktop. Mobile-first, because data entry happens in the market, kitchen or at the venue.

## 2. Goals

- Record every order with its pricing, menu, payments and status.
- Record every rupee spent, tagged to an event or to general overhead.
- Keep a running ledger for each staff member, including advances (_upad_) and dues.
- Track stock of groceries, vegetables and equipment.
- Show profit per event, monthly profit and outstanding dues.

## 3. Users and roles

| Role       | Who                      | Access                                                            |
| ---------- | ------------------------ | ----------------------------------------------------------------- |
| Owner      | Business owner           | Everything, including profit, cost and settings                   |
| Manager    | Trusted in-house manager | Orders, expenses, staff, inventory, reports                       |
| Accountant | Books and payments       | Expenses, payments, ledgers, reports                              |
| Supervisor | On-site entry            | Add attendance, issue stock, add expenses; no profit or cost view |

### Permissions matrix

| Feature                  | Owner | Manager | Accountant | Supervisor        |
| ------------------------ | ----- | ------- | ---------- | ----------------- |
| Create / edit orders     | Yes   | Yes     | View       | View own events   |
| Pricing and rate rules   | Yes   | Edit    | View       | No                |
| Add expenses             | Yes   | Yes     | Yes        | Yes (own entries) |
| Edit / delete expenses   | Yes   | Yes     | Yes        | No                |
| Staff ledger and payouts | Yes   | Yes     | Yes        | Attendance only   |
| Inventory in / out       | Yes   | Yes     | View       | Issue / return    |
| Profit and cost reports  | Yes   | Yes     | Yes        | No                |
| Users, roles, settings   | Yes   | No      | No         | No                |
| Audit log                | Yes   | View    | No         | No                |
| Change order status      | Yes   | No      | No         | No                |

Role rules must be enforced in the database (row level security), not only hidden in the UI.

## 4. Pricing engine (core requirement)

Pricing rules are **data, not code**, so the owner can change them without a developer.

### 4.1 Service types

- **Full service:** business buys ingredients and cooks. Charged by dish price or per plate.
- **Labour only (uchak):** client supplies ingredients. Charged by labour rate per dish.

**Hybrid:** a labour-only order where the client asks us to supply some items. Those items are logged as event expenses and are added to the bill as extras (final bill = total bill + extras).

### 4.2 Pricing modes (per order line)

1. **Per plate:** rate × guest count.
2. **Per dish:** each dish has its own price × guest count (or quantity).
3. **Uchak per dish:** labour rate per dish × guest count.
4. **Uchak lump sum:** fixed amount for a dish or the whole event.

**Direct quantity × price (fifth mode):** the line is a dish, a quantity and a price, and the total is quantity × price. No guest count, plate rate or uchak rule is needed. Use it for simple orders and for past orders entered manually.

### 4.3 Uchak calculation

```
uchak_amount = uchak_rate_per_dish × guest_count   (per dish line)
order_total  = sum(all dish lines) + extras − discount
```

**Example:** 1 dish at Rs 50 per dish for 100 guests = Rs 5,000. Three dishes at Rs 50 each for 100 guests = Rs 15,000.

- The rate can be overridden per order and per dish.
- A fixed lump sum can replace the calculated amount.
- Guest count has an **estimated** value (at quotation) and a **final** value (on the day). The bill uses the final count.

**Per batch and per event uchak:** per batch = rate × number of batches (a batch is a fixed number of plates); per event = one amount for the whole event. Each order line picks one mode, so a single event can mix them.

### 4.4 Extras and adjustments

Transport, serving staff, utensils, decoration, tent and counters, extra plates added on the day, discount, round-off.

## 5. Functional requirements

### 5.1 Orders and events

- Client details (name, phone, address), event type (wedding, pooja, _jaman_, corporate, other), date, time, venue.
- Menu per event with dishes and quantities.
- Status is fully manual: the owner sets it to any value at any time (Enquiry, Quotation, Confirmed, In Progress, Completed, Settled, Cancelled). Nothing changes automatically and no order of steps is enforced.
- Advance received, balance due and full payment history (cash, online, cheque).
- Calendar view with double-booking warning.
- Quotation and simple bill as PDF, shareable on WhatsApp.
- Clone a previous order as a starting point.

**Direct and past orders:** an order can be created directly from dishes with quantity and price, skipping quotation and pricing rules. Past orders can be entered manually with a past event date and any status, usually Completed, and their payments, expenses and staff earnings can be backfilled.

### 5.2 Dish master and recipes

- Dishes with names in Gujarati, Hindi and English.
- Default price and default uchak rate per dish.
- Recipe per dish: ingredients per 100 plates (or per kg).
- Guest count → auto-estimate of groceries and vegetables to buy.
- Estimated vs actual cost per dish.

### 5.3 Staff

- Types: head cook (_maharaj_), helper, waiter, cleaner, driver, team leader.
- Pay types: daily wage, per-event, per-dish uchak, monthly, team lump sum.
- Attendance per event.
- Advances (_upad_), deductions and payouts as ledger entries.
- Running balance and pending dues per person.
- Team payments: lump sum to a leader, with optional split among members.

**Pay status:** staff earn per event. Each earning is marked unpaid, then marked paid when settled, so one payment can cover several events without any splitting.

### 5.4 Expenses

- Editable categories: groceries, vegetables, gas/LPG, labour, transport, rental, miscellaneous.
- Each expense linked to an **event** or to **general overhead**.
- Vendor, payment mode (cash / online / cheque / credit), notes, receipt photo.
- Credit purchases create a vendor payable.
- Quick-entry form that needs minimal typing.

### 5.5 Inventory

- **Storable stock:** grains, oil, spices, pulses. Tracked by quantity.
- **Perishables:** vegetables, bought per event, usually consumed or wasted.
- Movements: purchase (in), issue to event (out), return, wastage, adjustment.
- Units and conversions (kg, g, litre, dozen, _mann_, oil tin).
- Low-stock alerts and a reorder list.
- Vendor price history to spot rising rates.
- **Equipment:** degs, burners, gas cylinders, tables; issue to event, return, loss and damage.
- Planned vs actual consumption per event.

### 5.6 Vendors and money flow

- Vendor ledger with payables (_udhar_) and payments.
- Client receivables and outstanding balances.
- Daily cash book.

### 5.7 Reports and dashboard

- Dashboard: upcoming events, dues, this month's income, expense and profit.
- Profit and loss per event and per month.
- Expenses by category, vendor and event.
- Staff payout summary and dues.
- Inventory consumption vs estimate.
- Outstanding client payments and vendor dues.
- Export to Excel and PDF.

### 5.8 Admin and settings

- Manage users and roles.
- Manage categories, units, staff types, event types and pricing rules.
- Business details for bills (name, address, phone, logo).
- Audit log: who changed what and when.
- Data export and scheduled backups.

## 6. Data model (draft)

All money is stored as integer **paise** (or `numeric`), never floating point. Stock and staff money use **append-only ledgers**. Records use soft delete.

| Table                                  | Key fields                                                                                    | Notes                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `profiles`                             | id, name, role                                                                                | Linked to auth users                             |
| `clients`                              | id, name, phone, address                                                                      |                                                  |
| `events`                               | id, client_id, type, date, time, venue, status, service_type, est_guests, final_guests, notes | The order                                        |
| `dishes`                               | id, name_gu, name_hi, name_en, default_price, default_uchak_rate                              | Dish master                                      |
| `event_dishes`                         | id, event_id, dish_id, pricing_mode, rate, quantity, lump_sum, line_total                     | Menu lines                                       |
| `event_extras`                         | id, event_id, label, amount                                                                   | Transport, tent, etc.                            |
| `event_payments`                       | id, event_id, amount, mode, paid_on, note                                                     | Advances and balance                             |
| `recipes`                              | id, dish_id, item_id, qty_per_100, unit                                                       | Ingredient needs                                 |
| `items`                                | id, name, type, unit, min_stock                                                               | Groceries, vegetables                            |
| `stock_movements`                      | id, item_id, event_id, type, qty, unit_cost, date                                             | Ledger                                           |
| `equipment`                            | id, name, total_qty                                                                           |                                                  |
| `equipment_movements`                  | id, equipment_id, event_id, type, qty                                                         | Issue, return, loss                              |
| `vendors`                              | id, name, phone                                                                               |                                                  |
| `expenses`                             | id, event_id (nullable), category_id, vendor_id, amount, mode, paid_on, receipt_url           | Null event = overhead                            |
| `vendor_payments`                      | id, vendor_id, amount, paid_on                                                                | Settles udhar                                    |
| `staff`                                | id, name, phone, type, default_pay_type, default_rate                                         |                                                  |
| `attendance`                           | id, event_id, staff_id, units, rate, amount                                                   | Per event                                        |
| `staff_ledger`                         | id, staff_id, event_id, type, amount, date                                                    | Earning (unpaid / paid), upad, payout, deduction |
| `categories`, `units`, `pricing_rules` |                                                                                               | Owner-editable settings                          |
| `audit_log`                            | id, table, record_id, action, old, new, user_id, at                                           |                                                  |

### Key calculations

- **Event revenue** = event total (see section 4).
- **Event cost** = linked expenses + staff earnings for that event.
- **Event profit** = revenue − event cost.
- **Stock balance** = sum of stock movements per item.
- **Staff balance** = earnings − advances − payouts + adjustments.
- **Client due** = event total − payments received.

## 7. Non-functional requirements

- **Responsive:** mobile-first layouts that also work well on desktop and tablet.
- **Installable:** works as a PWA on Android and iOS home screens.
- **Offline-tolerant:** weak-signal entry with later sync (Phase 3).
- **Languages:** Gujarati, Hindi and English UI; bills in English and Gujarati, with Gujarati-capable fonts on PDFs.
- **Locale:** INR formatting, DD/MM/YYYY dates, Indian digit grouping.
- **Speed:** common entries (expense, attendance) in under 30 seconds.
- **Security:** login required and kept across restarts until the user signs out, role-based access enforced in the database, HTTPS only.
- **Data safety:** weekly automated backup, plus manual export.
- **Auditability:** every change to money records is logged.
- **Cost:** Rs 0 recurring.

## 8. Proposed tech stack (Rs 0)

| Layer          | Choice                                                 |
| -------------- | ------------------------------------------------------ |
| Frontend       | React, Vite, TypeScript                                |
| UI             | Tailwind CSS, shadcn/ui                                |
| State and data | TanStack Query, Zustand                                |
| Forms          | React Hook Form, Zod                                   |
| Backend        | Supabase (Postgres, Auth, Row Level Security, Storage) |
| Business logic | Postgres views and functions                           |
| Hosting        | Cloudflare Pages or Vercel (free)                      |
| Mobile         | PWA (vite-plugin-pwa)                                  |
| Offline        | IndexedDB (Dexie) queue, Phase 3                       |
| Bills / PDF    | @react-pdf/renderer                                    |
| Sharing        | Web Share API, `wa.me` links                           |
| Reports        | Recharts, SheetJS (Excel)                              |
| Languages      | i18next, Noto Sans Gujarati                            |
| Backups        | GitHub Actions scheduled `pg_dump`                     |

**Free-tier notes (verify current limits before committing):**

- Free Supabase projects can pause after about a week of inactivity.
- The free plan has limited database and storage size; compress receipt photos.
- Automatic downloadable backups are not included on free plans, so scheduled dumps are required.

## 9. Phases

**Phase 1 – MVP**

- Login and roles
- Clients, dish master, orders with all pricing modes, direct orders and manual entry of past orders
- Payments and simple bill PDF
- Expenses linked to events
- Staff, attendance and ledger
- Basic reports (profit per event, dues)

**Phase 2**

- Recipes and auto-estimate of ingredients
- Inventory with stock movements and alerts
- Vendor ledger and cash book
- Audit log and Excel export

**Phase 3**

- WhatsApp sharing polish
- Offline entry and sync
- Equipment tracking
- Advanced analytics and trends

## 10. Decisions

| Question                       | Decision                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| Uchak basis                    | Per dish × guests by default; also per batch, per event or as a lump sum, chosen per order line  |
| Expenses on uchak events       | Still recorded: clients sometimes ask us to supply extra items, so full expense tracking applies |
| Staff payment                  | Mostly per event; one payout can settle 2–3 orders together                                      |
| Bill language                  | English and Gujarati                                                                             |
| Payment modes                  | Cash, online and cheque                                                                          |
| Client access                  | Clients only receive a shared bill; everything else is internal                                  |
| Owner of accounts and backups  | You (project owner)                                                                              |
| Data import                    | No import; past orders are entered manually with a past date and any status                      |
| What is a batch                | A fixed number of plates, set per dish or order line                                             |
| Payout covering several orders | No splitting: each event's staff earning is marked unpaid, then marked paid when settled         |
| Extras on labour-only orders   | Added as extras: final bill = total bill + extras                                                |
| Order status                   | Fully manual, changed by the owner; any status can be set at any time                            |
| Direct orders                  | Order lines of dish, quantity and price, with no uchak or plate rules                            |
| Past orders                    | Added manually with a past date and any status, e.g. Completed                                   |

## 11. Assumptions

- One business, one location, 2–3 users.
- Uchak defaults to labour rate per dish × guest count; per batch, per event and lump sum are also supported.
- Simple bills only, in English and Gujarati; GST invoicing is out of scope for now.
- Clients receive a shared bill only; there is no client login.
- No data import; past orders are entered manually, and order status is changed manually by the owner.
- All required services must stay within free tiers.

## 12. Project structure

The SQL schema file (`supabase/migrations/0001_schema.sql`) is the source of truth for the database; section 6 is only a summary.

```text
catering-app/
├─ docs/                 REQUIREMENTS.md, AGENTS.md
├─ supabase/migrations/  0001_schema.sql
├─ public/               PWA icons, manifest assets
└─ src/
   ├─ main.tsx, App.tsx, router.tsx
   ├─ lib/               supabase.ts, money.ts (paise <-> INR), format.ts, i18n.ts
   ├─ types/             database.ts (generated by supabase gen types)
   ├─ stores/            ui.ts (Zustand: sidebar, language, filters)
   ├─ hooks/             TanStack Query hooks per module
   ├─ components/
   │  ├─ ui/              shadcn/ui components
   │  ├─ layout/          AppShell, Sidebar (desktop), BottomNav (mobile)
   │  └─ common/          MoneyInput, DataTable, StatusSelect, ConfirmDialog
   ├─ features/          auth, orders, dishes, expenses, staff,
   │                     inventory, vendors, reports, settings
   ├─ pdf/               BillPdf.tsx (English and Gujarati)
   └─ locales/           en.json, gu.json, hi.json
```

**Conventions**

- Money is always integer paise. Convert only in `money.ts` and `MoneyInput`.
- Row Level Security is the real security boundary; route guards by role are only for a cleaner UI.
- Only the owner sees the order status control; the database also enforces it.
- Line totals shown in the order form use the same formula as `calc_line_total` in the schema.
- Mobile first: bottom navigation on phones, sidebar on desktop, forms usable one-handed.

## 13. Screens and routes

| Route                                | Screen                   | Roles                         | Notes                                                                        |
| ------------------------------------ | ------------------------ | ----------------------------- | ---------------------------------------------------------------------------- |
| `/login`                             | Sign in                  | All                           | Email and password                                                           |
| `/`                                  | Dashboard                | Owner, Manager, Accountant    | Upcoming events, dues, month income, expense, profit                         |
| `/orders`                            | Orders list              | Owner, Manager, Accountant    | Filter by status, date, client                                               |
| `/orders/new`                        | New order                | Owner, Manager                | Includes direct order and past-order entry                                   |
| `/orders/:id`                        | Order detail             | All (limited for Supervisor)  | Tabs: Menu and pricing, Payments, Expenses, Staff, Stock and equipment, Bill |
| `/calendar`                          | Calendar                 | Owner, Manager, Supervisor    | Double-booking warning                                                       |
| `/dishes`, `/dishes/:id`             | Dish master and recipe   | Owner, Manager                | Gujarati, Hindi, English names                                               |
| `/expenses`, `/expenses/new`         | Expenses and quick entry | All (own only for Supervisor) | Receipt photo upload                                                         |
| `/staff`, `/staff/:id`               | Staff and ledger         | Owner, Manager, Accountant    | Mark earnings unpaid or paid, advances, deductions                           |
| `/attendance`                        | Event attendance         | Supervisor and above          | No money shown                                                               |
| `/inventory`, `/inventory/movements` | Stock and movements      | All                           | Low-stock list, issue to event, wastage                                      |
| `/equipment`                         | Equipment                | All                           | Issue, return, loss, damage                                                  |
| `/vendors`, `/vendors/:id`           | Vendors and payables     | Owner, Manager, Accountant    | Udhar and payments                                                           |
| `/reports`                           | Reports                  | Owner, Manager, Accountant    | Profit per event, monthly P&L, Excel and PDF export                          |
| `/settings`                          | Settings                 | Owner                         | Users, categories, units, pricing rules, business details                    |
| `/audit`                             | Audit log                | Owner, Manager                | Read only                                                                    |

### Order form

Sections in one scrollable form: client, event details, service type, menu lines, extras, discount, totals. Each menu line picks a pricing mode and shows its total live. The status control is a plain dropdown for the owner and is read only for others. The date picker allows past dates for manual entry. A "Direct order" shortcut starts the form with the direct quantity × price mode.

## 14. Suggested build order

1. Project setup: Vite, Tailwind, shadcn/ui, PWA plugin, Supabase client, auth, role guard, app shell.
2. Master data: dishes, staff, vendors, categories, units.
3. Orders: order form, payments, bill PDF.
4. Expenses: quick entry and receipt upload.
5. Staff: attendance, ledger, paid and unpaid marking.
6. Dashboard and reports.
7. Inventory, recipes, equipment.
8. Offline entry, backups workflow and polish.
