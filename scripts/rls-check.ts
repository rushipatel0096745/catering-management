import fs from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database.ts';

function readEnvFile(file: string): Record<string, string> {
  if (!fs.existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const dotEnv = readEnvFile('.env');
const env = (k: string) => process.env[k] ?? dotEnv[k] ?? '';

const STAGING_URL = env('STAGING_SUPABASE_URL').replace(/\/+$/, '');
const STAGING_ANON_KEY = env('STAGING_SUPABASE_ANON_KEY');
const PROD_URL = env('VITE_SUPABASE_URL').replace(/\/+$/, '');

if (!STAGING_URL || !STAGING_ANON_KEY) {
  console.error('Missing STAGING_SUPABASE_URL or STAGING_SUPABASE_ANON_KEY.');
  process.exit(1);
}
if (PROD_URL && STAGING_URL === PROD_URL) {
  console.error('REFUSED: STAGING_SUPABASE_URL matches production VITE_SUPABASE_URL.');
  process.exit(1);
}

const CREDS = {
  owner: { email: env('RLS_OWNER_EMAIL'), password: env('RLS_OWNER_PASSWORD') },
  manager: { email: env('RLS_MANAGER_EMAIL'), password: env('RLS_MANAGER_PASSWORD') },
  accountant: { email: env('RLS_ACCOUNTANT_EMAIL'), password: env('RLS_ACCOUNTANT_PASSWORD') },
  supervisor: { email: env('RLS_SUPERVISOR_EMAIL'), password: env('RLS_SUPERVISOR_PASSWORD') },
} as const;

for (const [role, c] of Object.entries(CREDS)) {
  if (!c.email || !c.password) {
    console.error(`Missing credentials for ${role} (RLS_${role.toUpperCase()}_EMAIL / _PASSWORD).`);
    process.exit(1);
  }
}

type Client = SupabaseClient<Database>;
const makeClient = (): Client =>
  createClient<Database>(STAGING_URL, STAGING_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function signIn(role: keyof typeof CREDS): Promise<{ client: Client; userId: string }> {
  const client = makeClient();
  const { data, error } = await client.auth.signInWithPassword(CREDS[role]);
  if (error || !data.user) throw new Error(`Sign-in failed for ${role}: ${error?.message}`);
  return { client, userId: data.user.id };
}

type Result = { role: string; check: string; pass: boolean; detail: string };
const results: Result[] = [];

async function check(role: string, name: string, fn: () => Promise<string | void>) {
  try {
    const detail = (await fn()) ?? 'ok';
    results.push({ role, check: name, pass: true, detail });
  } catch (err) {
    results.push({ role, check: name, pass: false, detail: err instanceof Error ? err.message : String(err) });
  }
}

const assert = (cond: unknown, msg: string) => {
  if (!cond) throw new Error(msg);
};

const cleanup: { table: keyof Database['public']['Tables']; id: string }[] = [];
const track = (table: keyof Database['public']['Tables'], id: string) => cleanup.push({ table, id });

const anon = makeClient();
const ownerAuth = await signIn('owner');
const managerAuth = await signIn('manager');
const accountantAuth = await signIn('accountant');
const supervisorAuth = await signIn('supervisor');

// Seed minimal owner records for cross-role checks
let seedEventId = '';
let seedExpenseId = '';
let seedStaffId = '';
let seedItemId = '';
let seedUnitId = '';

try {
  const { data: ev, error: evErr } = await ownerAuth.client
    .from('events')
    .insert({ event_date: '2026-12-31', title: '__rls_seed_event__' })
    .select('id')
    .single();
  if (evErr) throw evErr;
  seedEventId = ev.id;
  track('events', seedEventId);

  const { data: exp, error: expErr } = await ownerAuth.client
    .from('expenses')
    .insert({ amount_paise: 1000, paid_on: '2026-12-31', description: '__rls_seed_expense__', created_by: ownerAuth.userId })
    .select('id')
    .single();
  if (expErr) throw expErr;
  seedExpenseId = exp.id;
  track('expenses', seedExpenseId);

  const { data: st, error: stErr } = await ownerAuth.client
    .from('staff')
    .insert({ name: '__rls_seed_staff__', role_type: 'helper', pay_type: 'daily', default_rate_paise: 50000 })
    .select('id')
    .single();
  if (stErr) throw stErr;
  seedStaffId = st.id;
  track('staff', seedStaffId);

  const { data: unit, error: unitErr } = await ownerAuth.client
    .from('units')
    .insert({ code: '__rls_u__', name_en: '__rls_unit__' })
    .select('id')
    .single();
  if (unitErr) throw unitErr;
  seedUnitId = unit.id;
  track('units', seedUnitId);

  const { data: item, error: itemErr } = await ownerAuth.client
    .from('items')
    .insert({ name_en: '__rls_seed_item__', base_unit_id: seedUnitId })
    .select('id')
    .single();
  if (itemErr) throw itemErr;
  seedItemId = item.id;
  track('items', seedItemId);

  // --- Anonymous ---
  for (const tbl of ['events', 'expenses', 'staff', 'profiles', 'supervisor_events'] as const) {
    await check('anon', `cannot read ${tbl}`, async () => {
      const { data, error } = await anon.from(tbl).select('*').limit(1);
      assert(error || (data?.length ?? 0) === 0, `unexpectedly read ${tbl}`);
    });
  }
  await check('anon', 'can call ping()', async () => {
    const { data, error } = await anon.rpc('ping');
    assert(!error && Boolean(data), error?.message ?? 'no timestamp');
  });

  // --- Supervisor ---
  for (const view of [
    'event_financials', 'event_payments', 'staff', 'staff_ledger',
    'cash_book', 'vendor_balances', 'stock_value', 'recipes',
  ] as const) {
    await check('supervisor', `cannot read ${view}`, async () => {
      const { data, error } = await supervisorAuth.client.from(view).select('*').limit(1);
      assert(error || (data?.length ?? 0) === 0, `unexpectedly read ${view}`);
    });
  }
  await check('supervisor', 'cannot read others expenses', async () => {
    const { data, error } = await supervisorAuth.client.from('expenses').select('id').eq('id', seedExpenseId);
    assert(error || (data?.length ?? 0) === 0, 'read owner expense');
  });
  await check('supervisor', 'cannot read others stock_movements', async () => {
    const { data: m } = await ownerAuth.client
      .from('stock_movements')
      .insert({ item_id: seedItemId, move_type: 'purchase', qty: 1, unit_cost_paise: 100, created_by: ownerAuth.userId })
      .select('id')
      .single();
    if (m) track('stock_movements', m.id);
    const { data, error } = await supervisorAuth.client.from('stock_movements').select('id').eq('id', m!.id);
    assert(error || (data?.length ?? 0) === 0, 'read owner stock_movement');
  });
  for (const view of ['supervisor_events', 'supervisor_menu', 'staff_public', 'stock_balance'] as const) {
    await check('supervisor', `can read ${view}`, async () => {
      const { error } = await supervisorAuth.client.from(view).select('*').limit(1);
      assert(!error, error?.message ?? 'read failed');
    });
  }
  await check('supervisor', 'can insert attendance, own expense, issue movement', async () => {
    const { data: att, error: e1 } = await supervisorAuth.client
      .from('attendance')
      .insert({ staff_id: seedStaffId, work_date: '2026-12-31', status: 'present', marked_by: supervisorAuth.userId })
      .select('id')
      .single();
    assert(!e1 && att, e1?.message ?? 'attendance insert failed');
    track('attendance', att.id);

    const { data: exp, error: e2 } = await supervisorAuth.client
      .from('expenses')
      .insert({ amount_paise: 500, paid_on: '2026-12-31', description: '__rls_sup_exp__', created_by: supervisorAuth.userId })
      .select('id')
      .single();
    assert(!e2 && exp, e2?.message ?? 'expense insert failed');
    track('expenses', exp.id);

    const { data: mv, error: e3 } = await supervisorAuth.client
      .from('stock_movements')
      .insert({ item_id: seedItemId, move_type: 'issue', qty: 1, created_by: supervisorAuth.userId })
      .select('id')
      .single();
    assert(!e3 && mv, e3?.message ?? 'stock issue insert failed');
    track('stock_movements', mv.id);

    const { data: upd, error: e4 } = await supervisorAuth.client
      .from('expenses')
      .update({ amount_paise: 999 })
      .eq('id', exp.id)
      .select('id');
    assert(e4 || (upd?.length ?? 0) === 0, 'supervisor updated expense');
  });
  await check('supervisor', 'cannot change order status', async () => {
    const { data, error } = await supervisorAuth.client
      .from('events')
      .update({ status: 'confirmed' })
      .eq('id', seedEventId)
      .select('id');
    assert(error || (data?.length ?? 0) === 0, 'supervisor changed order status');
  });

  // --- Manager ---
  await check('manager', 'can create and update orders and expenses', async () => {
    const { data: ev, error: e1 } = await managerAuth.client
      .from('events')
      .insert({ event_date: '2026-12-31', title: '__rls_mgr_event__' })
      .select('id')
      .single();
    assert(!e1 && ev, e1?.message ?? 'order insert failed');
    track('events', ev.id);

    const { error: e2 } = await managerAuth.client.from('events').update({ venue: 'Test Hall' }).eq('id', ev.id);
    assert(!e2, e2?.message ?? 'order update failed');

    const { data: exp, error: e3 } = await managerAuth.client
      .from('expenses')
      .insert({ amount_paise: 700, paid_on: '2026-12-31', description: '__rls_mgr_exp__', created_by: managerAuth.userId })
      .select('id')
      .single();
    assert(!e3 && exp, e3?.message ?? 'expense insert failed');
    track('expenses', exp.id);

    const { error: e4 } = await managerAuth.client.from('expenses').update({ amount_paise: 800 }).eq('id', exp.id);
    assert(!e4, e4?.message ?? 'expense update failed');
  });
  await check('manager', 'cannot change order status', async () => {
    const { error } = await managerAuth.client.from('events').update({ status: 'confirmed' }).eq('id', seedEventId);
    assert(Boolean(error), 'manager changed order status');
  });
  await check('manager', 'cannot read others profiles', async () => {
    const { data, error } = await managerAuth.client.from('profiles').select('id').neq('id', managerAuth.userId);
    assert(error || (data?.length ?? 0) === 0, 'manager read other profiles');
  });
  await check('manager', 'cannot call system_stats()', async () => {
    const { error } = await managerAuth.client.rpc('system_stats');
    assert(Boolean(error), 'manager called system_stats');
  });

  // --- Accountant ---
  await check('accountant', 'can read event_financials and cash_book', async () => {
    const r1 = await accountantAuth.client.from('event_financials').select('event_id').limit(1);
    assert(!r1.error, r1.error?.message ?? 'event_financials failed');
    const r2 = await accountantAuth.client.from('cash_book').select('ref_id').limit(1);
    assert(!r2.error, r2.error?.message ?? 'cash_book failed');
  });
  await check('accountant', 'can insert expense and payment', async () => {
    const { data: exp, error: e1 } = await accountantAuth.client
      .from('expenses')
      .insert({ amount_paise: 600, paid_on: '2026-12-31', description: '__rls_acc_exp__', created_by: accountantAuth.userId })
      .select('id')
      .single();
    assert(!e1 && exp, e1?.message ?? 'expense insert failed');
    track('expenses', exp.id);

    const { data: pay, error: e2 } = await accountantAuth.client
      .from('event_payments')
      .insert({ event_id: seedEventId, amount_paise: 1000, paid_on: '2026-12-31', created_by: accountantAuth.userId })
      .select('id')
      .single();
    assert(!e2 && pay, e2?.message ?? 'payment insert failed');
    track('event_payments', pay.id);
  });
  await check('accountant', 'cannot insert order or change status', async () => {
    const { error: e1 } = await accountantAuth.client
      .from('events')
      .insert({ event_date: '2026-12-31', title: '__rls_acc_event__' });
    assert(Boolean(e1), 'accountant inserted order');

    const { data, error: e2 } = await accountantAuth.client
      .from('events')
      .update({ status: 'confirmed' })
      .eq('id', seedEventId)
      .select('id');
    assert(e2 || (data?.length ?? 0) === 0, 'accountant changed order status');
  });

  // --- Owner ---
  await check('owner', 'can change order status', async () => {
    const { error } = await ownerAuth.client.from('events').update({ status: 'confirmed' }).eq('id', seedEventId);
    assert(!error, error?.message ?? 'owner status update failed');
  });
  await check('owner', 'can read everything and call system_stats()', async () => {
    const [r1, r2, r3] = await Promise.all([
      ownerAuth.client.from('event_financials').select('event_id').limit(1),
      ownerAuth.client.from('cash_book').select('ref_id').limit(1),
      ownerAuth.client.rpc('system_stats'),
    ]);
    assert(!r1.error && !r2.error && !r3.error, 'owner read/rpc failed');
  });
} finally {
  for (const row of cleanup.reverse()) {
    await ownerAuth.client.from(row.table).delete().eq('id', row.id);
  }
}

console.table(results.map((r) => ({ Role: r.role, Check: r.check, Result: r.pass ? 'PASS' : 'FAIL', Detail: r.detail })));
const failed = results.filter((r) => !r.pass).length;
if (failed > 0) {
  console.error(`\n${failed} RLS check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} RLS checks passed.`);
