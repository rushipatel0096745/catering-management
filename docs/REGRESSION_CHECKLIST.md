# Regression checklist

Run this after every UI phase, on the production build
(`npm run build && npm run preview`), at 375 px and at 1280 px. Tick every line.
If any line fails, stop and fix it before going on.

There is no staging project, so be careful with real data:

- Lines that only look at screens (layout, language, roles, navigation) are safe
  to check on real data.
- For lines that create records (orders, payments, expenses, stock, staff), use a
  few clearly named TEST records, and delete them afterwards (deleting is a soft
  delete, so they disappear from totals and reports). Note that the bill number
  counter does not go back, so a deleted test order leaves a gap in the bill
  numbers. Do these checks once at the end, not after every phase.
- The agent's automated tests use fake mocked data and never touch the real
  project.

## Sign in and language

- [ ] Sign in as owner; reload; close and reopen the browser: still signed in
- [ ] Sign out returns to login; the back button does not show protected pages
- [ ] Switch English, Gujarati, Hindi: no raw keys such as `orders.form.x` anywhere
- [ ] Gujarati text is not clipped and has no broken letters

## Orders

- [ ] New order: 100 plates, uchak per dish, Rs 50 -> Rs 5,000 in form, list, detail
- [ ] Per-batch line (120 plates, batch 50, Rs 2,000) -> Rs 6,000
- [ ] Direct order 10 x Rs 120 -> Rs 1,200
- [ ] Per-plate thali with included dishes: total unchanged by the dishes list
- [ ] Extra Rs 500 and discount Rs 200 change the total correctly
- [ ] Past-dated order with status Completed can be saved (owner)
- [ ] Manager cannot see or change status; new order saves as Enquiry
- [ ] Pickers (dish, client, event type) open real searchable lists; custom text works

## Money

- [ ] Add a Rs 2,000 cash payment: received, due update in tab, header and list
- [ ] "Pay full balance" makes due Rs 0; deleting that payment restores it
- [ ] English bill and Gujarati bill PDFs render; quotation shows total only
- [ ] Share opens the share sheet (phone) or downloads plus WhatsApp link (desktop)
- [ ] Expense with camera photo saves in under 30 seconds; receipt opens
- [ ] Credit expense without vendor is rejected
- [ ] Vendor payable rises with a credit purchase, falls with a payment
- [ ] Cash book: cash and bank balances match the dashboard cards

## Staff

- [ ] Supervisor marks attendance; sees no rates or amounts
- [ ] Create earnings from attendance: no duplicates on second run
- [ ] Settle two earnings with an advance and a deduction: payout correct, undo works

## Inventory

- [ ] Purchase with unit conversion (2 mann = 40 kg); stock updates; cash book unchanged
- [ ] Issue to event lowers stock and adds to the order's Stock used
- [ ] Equipment issue and return checklist (returned, lost, damaged) counts correctly
- [ ] Low-stock badge and reorder list

## Reports and calendar

- [ ] Profit per event, Monthly P&L and Expenses tabs show consistent totals
- [ ] Excel export opens with real numbers; print view fits A4 landscape
- [ ] Calendar: day colours for full and overbooked; blocked dates grey; reschedule works
- [ ] An order dated 31 December shows on 31 December

## Roles

- [x] Supervisor: no prices, profit, vendor balances, cash book, reports anywhere *(verified via mocked `e2e`)*
- [x] Accountant: read access to money screens, cannot create orders *(verified via mocked `e2e`)*
- [x] Manager: cannot open Users or business settings *(verified via mocked `e2e`)*

## Phone and install

- [x] No horizontal scrolling on any screen at 375 px *(verified via `npm run e2e` across all 4 roles)*
- [x] Tap targets are comfortable; fixed bars do not cover content or the keyboard *(44 px mobile buttons + safe-area sticky bars)*
- [ ] Installed PWA opens signed in; a new deploy shows the reload toast
