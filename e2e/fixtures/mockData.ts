import type { Route } from '@playwright/test';

export type MockRole = 'owner' | 'manager' | 'accountant' | 'supervisor';

export const MOCK_PROFILES: Record<
  MockRole,
  { id: string; full_name: string; role: MockRole; active: boolean }
> = {
  owner: { id: 'user-owner', full_name: 'Ketan Patel', role: 'owner', active: true },
  manager: { id: 'user-manager', full_name: 'Nirav Desai', role: 'manager', active: true },
  accountant: { id: 'user-accountant', full_name: 'Hetal Joshi', role: 'accountant', active: true },
  supervisor: { id: 'user-supervisor', full_name: 'Raju Parmar', role: 'supervisor', active: true },
};

const today = new Date().toISOString().slice(0, 10);

export const FIXTURES: Record<string, unknown[]> = {
  business_settings: [
    {
      id: 1,
      business_name: 'Shreeji Catering',
      address: 'SG Highway, Ahmedabad',
      phone: '9876543210',
      logo_path: null,
      bill_prefix: 'SC-',
      bill_footer: 'Thank you for your business',
      books_start_date: '2026-04-01',
      opening_cash_paise: 5000000,
      opening_bank_paise: 15000000,
      daily_event_limit: 2,
    },
  ],
  units: [
    { id: 'unit-kg', code: 'kg', name_en: 'Kilogram', name_gu: 'કિલો', name_hi: 'किलो' },
    { id: 'unit-ltr', code: 'ltr', name_en: 'Litre', name_gu: 'લિટર', name_hi: 'लीटर' },
  ],
  expense_categories: [
    { id: 'cat-veg', name: 'Vegetables', active: true },
    { id: 'cat-gas', name: 'Gas & Fuel', active: true },
  ],
  pricing_rules: [
    { id: 'rule-1', name: 'Standard Thali', mode: 'per_plate', default_rate_paise: 45000, batch_size: null, active: true },
  ],
  dishes: [
    { id: 'dish-1', name_en: 'Undhiyu', name_gu: 'ઊંધિયું', name_hi: 'उंधियू', default_price_paise: 12000, default_uchak_rate_paise: 10000, active: true },
    { id: 'dish-2', name_en: 'Jalebi', name_gu: 'જલેબી', name_hi: 'जलेबी', default_price_paise: 8000, default_uchak_rate_paise: 7000, active: true },
    { id: 'dish-3', name_en: 'Dal Dhokli', name_gu: 'દાળ ઢોકળી', name_hi: 'दाल ढोकली', default_price_paise: 9000, default_uchak_rate_paise: 8000, active: true },
  ],
  clients: [
    { id: 'cli-1', name: 'Rameshbhai Patel', phone: '9825011111', address: 'Navrangpura, Ahmedabad' },
    { id: 'cli-2', name: 'Meenaben Shah', phone: '9825022222', address: 'Satellite, Ahmedabad' },
  ],
  events: [
    {
      id: 'ord-1',
      bill_no: 101,
      client_id: 'cli-1',
      title: 'Patel Wedding Dinner',
      event_type: 'wedding',
      event_date: today,
      event_time: '19:30:00',
      venue: 'Sardar Patel Hall',
      est_guests: 300,
      final_guests: 320,
      service_type: 'full_service',
      status: 'confirmed',
      discount_paise: 50000,
      notes: 'Jain counter separate',
      clients: { name: 'Rameshbhai Patel', phone: '9825011111' },
    },
    {
      id: 'ord-2',
      bill_no: 102,
      client_id: 'cli-2',
      title: 'Shah House Pooja',
      event_type: 'pooja',
      event_date: today,
      event_time: '11:00:00',
      venue: 'Satellite Residency',
      est_guests: 100,
      final_guests: null,
      service_type: 'full_service',
      status: 'quotation',
      discount_paise: 0,
      notes: null,
      clients: { name: 'Meenaben Shah', phone: '9825022222' },
    },
    {
      id: 'ord-3',
      bill_no: 103,
      client_id: 'cli-1',
      title: 'Corporate Lunch',
      event_type: 'corporate',
      event_date: '2026-11-20',
      event_time: '13:00:00',
      venue: 'Prahlad Nagar',
      est_guests: 150,
      final_guests: 150,
      service_type: 'hybrid',
      status: 'completed',
      discount_paise: 0,
      notes: null,
      clients: { name: 'Rameshbhai Patel', phone: '9825011111' },
    },
  ],
  supervisor_events: [
    {
      id: 'ord-1',
      event_date: today,
      event_time: '19:30:00',
      title: 'Patel Wedding Dinner',
      event_type: 'wedding',
      venue: 'Sardar Patel Hall',
      status: 'confirmed',
      est_guests: 300,
      final_guests: 320,
    },
  ],
  event_financials: [
    {
      event_id: 'ord-1',
      bill_no: 101,
      title: 'Patel Wedding Dinner',
      event_date: today,
      status: 'confirmed',
      client_id: 'cli-1',
      client_name: 'Rameshbhai Patel',
      menu_total_paise: 14400000,
      extras_paise: 500000,
      discount_paise: 50000,
      bill_total_paise: 14850000,
      received_paise: 5000000,
      due_paise: 9850000,
      expenses_paise: 2500000,
      staff_cost_paise: 800000,
      profit_paise: 11550000,
    },
    {
      event_id: 'ord-2',
      bill_no: 102,
      title: 'Shah House Pooja',
      event_date: today,
      status: 'quotation',
      client_id: 'cli-2',
      client_name: 'Meenaben Shah',
      menu_total_paise: 4500000,
      extras_paise: 0,
      discount_paise: 0,
      bill_total_paise: 4500000,
      received_paise: 0,
      due_paise: 4500000,
      expenses_paise: 0,
      staff_cost_paise: 0,
      profit_paise: 4500000,
    },
  ],
  event_dishes: [
    {
      id: 'ed-1',
      event_id: 'ord-1',
      dish_id: 'dish-1',
      dish_name: 'Undhiyu',
      pricing_mode: 'uchak_per_dish',
      quantity: 320,
      rate_paise: 10000,
      batch_size: null,
      lump_sum_paise: null,
      line_total_paise: 3200000,
      note: null,
    },
  ],
  event_extras: [
    { id: 'ex-1', event_id: 'ord-1', label: 'Counter Setup', amount_paise: 500000 },
  ],
  event_payments: [
    { id: 'pay-1', event_id: 'ord-1', paid_on: today, amount_paise: 5000000, mode: 'online', note: 'Advance' },
  ],
  expenses: [
    {
      id: 'exp-1',
      paid_on: today,
      amount_paise: 250000,
      mode: 'cash',
      description: 'Fresh vegetables',
      category_id: 'cat-veg',
      event_id: 'ord-1',
      vendor_id: 'ven-1',
      is_stock_purchase: false,
      receipt_path: null,
      created_by: 'user-owner',
    },
  ],
  vendors: [
    { id: 'ven-1', name: 'Sardar Veg Mart', phone: '9898012345', notes: 'Morning delivery' },
  ],
  vendor_balances: [
    { vendor_id: 'ven-1', name: 'Sardar Veg Mart', billed_paise: 500000, paid_paise: 200000, payable_paise: 300000 },
  ],
  staff: [
    { id: 'staff-1', name: 'Bhavesh Maharaj', phone: '9825100001', role_type: 'maharaj', pay_type: 'per_event', default_rate_paise: 250000, active: true },
    { id: 'staff-2', name: 'Kiran Helper', phone: '9825100002', role_type: 'helper', pay_type: 'daily', default_rate_paise: 60000, active: true },
  ],
  staff_public: [
    { id: 'staff-1', name: 'Bhavesh Maharaj', role_type: 'maharaj', active: true },
    { id: 'staff-2', name: 'Kiran Helper', role_type: 'helper', active: true },
  ],
  staff_balances: [
    { staff_id: 'staff-1', name: 'Bhavesh Maharaj', unpaid_earnings_paise: 250000, advances_paise: 50000, deductions_paise: 0, net_due_paise: 200000 },
  ],
  items: [
    { id: 'item-1', name_en: 'Basmati Rice', name_gu: 'બાસમતી ચોખા', name_hi: 'बासमती चावल', unit: 'kg', kind: 'storable', min_stock: 25, active: true },
    { id: 'item-2', name_en: 'Groundnut Oil', name_gu: 'સીંગતેલ', name_hi: 'मूंगफली तेल', unit: 'ltr', kind: 'storable', min_stock: 15, active: true },
  ],
  stock_balance: [
    { item_id: 'item-1', name_en: 'Basmati Rice', name_gu: 'બાસમતી ચોખા', name_hi: 'बासमती चावल', unit_code: 'kg', qty_on_hand: 10, min_stock: 25, is_low: true },
    { item_id: 'item-2', name_en: 'Groundnut Oil', name_gu: 'સીંગતેલ', name_hi: 'मूंगफली तेल', unit_code: 'ltr', qty_on_hand: 40, min_stock: 15, is_low: false },
  ],
  stock_value: [
    { item_id: 'item-1', qty_on_hand: 10, avg_cost_paise: 9000, value_paise: 90000 },
  ],
  equipment: [
    { id: 'eq-1', name_en: 'Chafing Dish', name_gu: 'શેફિંગ ડિશ', name_hi: 'शेफिंग डिश', total_qty: 20, active: true },
  ],
  equipment_status: [
    { equipment_id: 'eq-1', name_en: 'Chafing Dish', total_qty: 20, issued: 4, damaged: 0, lost: 0, available: 16 },
  ],
  cash_book: [
    { ref_id: 'pay-1', entry_date: today, account: 'bank', direction: 'in', source: 'event_payment', label: 'Patel Wedding', amount_paise: 5000000, mode: 'online', note: 'Advance' },
    { ref_id: 'exp-1', entry_date: today, account: 'cash', direction: 'out', source: 'expense', label: 'Fresh vegetables', amount_paise: 250000, mode: 'cash', note: null },
  ],
  monthly_pnl: [
    { month: `${today.slice(0, 7)}-01`, revenue_paise: 14850000, event_cost_paise: 3300000, overhead_paise: 250000, profit_paise: 11300000 },
  ],
  calendar_blocks: [
    { id: 'blk-1', start_date: today, end_date: today, title: 'Half Day Maintenance', notes: null },
  ],
  event_line_dishes: [],
  supervisor_menu: [
    { event_id: 'ord-1', line_id: 'ed-1', dish_name: 'Undhiyu', quantity: 320, note: null },
  ],
  recipes: [],
  attendance: [],
  item_price_history: [],
  cash_entries: [],
  event_ingredient_compare: [],
  staff_ledger: [],
  item_unit_conversions: [],
  stock_movements: [],
  vendor_payments: [],
};

function filterByQuery(rows: Record<string, unknown>[], url: URL): Record<string, unknown>[] {
  let out = rows;
  for (const [key, val] of url.searchParams.entries()) {
    if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
    if (val.startsWith('eq.')) {
      const target = val.slice(3);
      out = out.filter((r) => String(r[key] ?? '') === target);
    }
  }
  return out;
}

export async function handleSupabaseRoute(route: Route, role: MockRole) {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname;
  const profile = MOCK_PROFILES[role];

  if (path.startsWith('/auth/v1/user')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: profile.id, email: `${role}@example.com`, role: 'authenticated' }),
    });
  }

  if (path.startsWith('/auth/v1/')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  }

  if (path.startsWith('/storage/v1/')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  }

  if (path.startsWith('/rest/v1/rpc/')) {
    const fn = path.replace('/rest/v1/rpc/', '');
    if (fn === 'cash_book_opening') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ cash_paise: 5000000, bank_paise: 15000000 }]) });
    }
    if (fn === 'system_stats') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ db_size_bytes: 12000000, storage_bytes: 5000000, storage_files: 12 }]) });
    }
    if (fn === 'ping') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(new Date().toISOString()) });
    }
    if (fn === 'report_expense_totals' || fn === 'report_staff_payouts') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    }
    console.warn(`[MOCK WARN] Unhandled RPC: ${fn}`);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
  }

  if (path.startsWith('/rest/v1/')) {
    const table = path.replace('/rest/v1/', '');
    const accept = req.headers()['accept'] ?? '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');

    let rows: Record<string, unknown>[];
    if (table === 'profiles') {
      rows = Object.values(MOCK_PROFILES);
    } else if (table in FIXTURES) {
      rows = FIXTURES[table] as Record<string, unknown>[];
    } else {
      console.warn(`[MOCK WARN] Unhandled table/view: ${table}`);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? null : []),
      });
    }

    const filtered = filterByQuery(rows, url);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(isSingle ? (filtered[0] ?? null) : filtered),
    });
  }

  console.warn(`[MOCK WARN] Unhandled Supabase path: ${path}`);
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
}
