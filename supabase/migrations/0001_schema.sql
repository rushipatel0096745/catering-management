-- =====================================================================
-- Catering Management System - Supabase schema (v0.1)
-- Run in the Supabase SQL editor on a fresh project.
--
-- Conventions
--   * All money is stored as integer paise (bigint). Rs 50 = 5000.
--   * Stock and staff money are ledgers: add rows, do not edit balances.
--   * Soft delete via deleted_at on money and order tables.
--   * Roles: owner, manager, accountant, supervisor (enforced by RLS).
--   * The FIRST user who signs up becomes the owner. After creating
--     your team's accounts, turn OFF public sign-ups in
--     Authentication > Providers/Settings.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type app_role as enum ('owner', 'manager', 'accountant', 'supervisor');

create type event_status as enum
  ('enquiry', 'quotation', 'confirmed', 'in_progress', 'completed', 'settled', 'cancelled');

create type service_type as enum ('full_service', 'labour_only', 'hybrid');

create type pricing_mode as enum (
  'direct',           -- dish x quantity x price (also used for past orders)
  'per_plate',        -- rate x plates
  'per_dish',         -- dish price x plates
  'uchak_per_dish',   -- labour rate per dish x plates
  'uchak_per_batch',  -- labour rate x number of batches (batch = fixed plates)
  'uchak_per_event',  -- one labour amount for the whole event
  'lump_sum'          -- fixed amount for a dish or the event
);

create type pay_mode as enum ('cash', 'online', 'cheque');
create type expense_pay_mode as enum ('cash', 'online', 'cheque', 'credit');
create type item_kind as enum ('storable', 'perishable');
create type stock_move_type as enum ('purchase', 'issue', 'return', 'wastage', 'adjustment');
create type equip_move_type as enum ('issue', 'return', 'loss', 'damage');
create type ledger_type as enum ('earning', 'advance', 'deduction', 'adjustment');

-- ---------- Users and roles -----------------------------------------
create table profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  role       app_role not null default 'supervisor',
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- Role of the logged-in user (null if not logged in or inactive).
create or replace function public.current_app_role()
returns app_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email, 'User'),
    case when not exists (select 1 from public.profiles)
         then 'owner'::app_role else 'supervisor'::app_role end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Settings (owner-editable lists) --------------------------
create table business_settings (
  id           int primary key default 1 check (id = 1),  -- single row
  business_name text not null default 'My Catering',
  address      text,
  phone        text,
  logo_path    text,
  bill_prefix  text not null default 'BILL-',
  bill_footer  text
);
insert into business_settings default values;

create table units (
  code text primary key,
  name text not null
);
insert into units (code, name) values
  ('kg', 'Kilogram'), ('g', 'Gram'), ('l', 'Litre'), ('ml', 'Millilitre'),
  ('dozen', 'Dozen'), ('pcs', 'Pieces'), ('mann', 'Mann (20 kg)'), ('tin', 'Oil tin');

create table expense_categories (
  id     uuid primary key default gen_random_uuid(),
  name   text not null unique,
  active boolean not null default true
);
insert into expense_categories (name) values
  ('Groceries'), ('Vegetables'), ('Gas / LPG'), ('Labour'),
  ('Transport'), ('Rental (utensils / tent)'), ('Miscellaneous');

create table pricing_rules (       -- default rates the UI can suggest
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  mode               pricing_mode not null,
  default_rate_paise bigint check (default_rate_paise >= 0),
  batch_size         numeric check (batch_size > 0),
  notes              text,
  active             boolean not null default true
);

-- ---------- Clients and orders --------------------------------------
create table clients (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text,
  address    text,
  notes      text,
  created_by uuid default auth.uid() references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table events (
  id             uuid primary key default gen_random_uuid(),
  bill_no        bigint unique generated by default as identity,
  client_id      uuid references clients (id),
  title          text,
  event_type     text,                      -- wedding, pooja, jaman, corporate...
  event_date     date not null,             -- may be in the past (manual entry)
  event_time     time,
  venue          text,
  status         event_status not null default 'enquiry',  -- manual, owner only
  service_type   service_type not null default 'full_service',
  est_guests     int check (est_guests >= 0),
  final_guests   int check (final_guests >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  notes          text,
  created_by     uuid default auth.uid() references profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index events_date_idx on events (event_date) where deleted_at is null;

create table dishes (
  id                       uuid primary key default gen_random_uuid(),
  name_en                  text not null,
  name_gu                  text,
  name_hi                  text,
  default_price_paise      bigint check (default_price_paise >= 0),
  default_uchak_rate_paise bigint check (default_uchak_rate_paise >= 0),
  active                   boolean not null default true,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- Line total rule. quantity = plates/guests for every mode except
-- uchak_per_event and lump_sum (those use lump_sum_paise).
create or replace function public.calc_line_total(
  p_mode pricing_mode, p_qty numeric, p_rate bigint,
  p_batch_size numeric, p_lump bigint
) returns bigint
language sql immutable
as $$
  select case p_mode
    when 'uchak_per_batch'
      then (ceil(p_qty / nullif(p_batch_size, 0)) * p_rate)::bigint
    when 'uchak_per_event' then coalesce(p_lump, 0)
    when 'lump_sum'        then coalesce(p_lump, 0)
    else round(coalesce(p_qty, 0) * coalesce(p_rate, 0))::bigint
  end
$$;

create table event_dishes (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null references events (id) on delete cascade,
  dish_id          uuid references dishes (id),
  dish_name        text,                     -- free text for one-off dishes
  pricing_mode     pricing_mode not null default 'direct',
  quantity         numeric not null default 0 check (quantity >= 0),
  rate_paise       bigint check (rate_paise >= 0),
  batch_size       numeric check (batch_size > 0),
  lump_sum_paise   bigint check (lump_sum_paise >= 0),
  line_total_paise bigint generated always as (
    public.calc_line_total(pricing_mode, quantity, rate_paise, batch_size, lump_sum_paise)
  ) stored,
  note             text,
  created_at       timestamptz not null default now(),
  check (dish_id is not null or dish_name is not null),
  check (pricing_mode <> 'uchak_per_batch' or batch_size is not null)
);
create index event_dishes_event_idx on event_dishes (event_id);

create table event_extras (        -- transport, tent, items we add, etc.
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events (id) on delete cascade,
  label        text not null,
  amount_paise bigint not null,
  created_at   timestamptz not null default now()
);

create table event_payments (      -- advance, balance, settlements
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events (id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  mode         pay_mode not null default 'cash',
  paid_on      date not null default current_date,
  note         text,
  created_by   uuid default auth.uid() references profiles (id),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index event_payments_event_idx on event_payments (event_id);

-- ---------- Vendors and expenses ------------------------------------
create table vendors (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table expenses (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid references events (id),    -- null = general overhead
  category_id   uuid references expense_categories (id),
  vendor_id     uuid references vendors (id),
  description   text,
  amount_paise  bigint not null check (amount_paise > 0),
  mode          expense_pay_mode not null default 'cash',
  paid_on       date not null default current_date,
  receipt_path  text,                           -- Supabase Storage path
  created_by    uuid default auth.uid() references profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index expenses_event_idx on expenses (event_id);
create index expenses_date_idx  on expenses (paid_on);

create table vendor_payments (     -- settles credit (udhar) purchases
  id           uuid primary key default gen_random_uuid(),
  vendor_id    uuid not null references vendors (id),
  amount_paise bigint not null check (amount_paise > 0),
  mode         pay_mode not null default 'cash',
  paid_on      date not null default current_date,
  note         text,
  created_by   uuid default auth.uid() references profiles (id),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

-- ---------- Staff ----------------------------------------------------
create table staff (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  phone              text,
  staff_type         text,           -- maharaj, helper, waiter, cleaner, driver, team leader
  default_pay_type   text,           -- per_event, daily, per_dish, monthly, team
  default_rate_paise bigint check (default_rate_paise >= 0),
  is_team_leader     boolean not null default false,
  active             boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table attendance (          -- no money: supervisors can mark this
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events (id) on delete cascade,
  staff_id   uuid not null references staff (id),
  units      numeric not null default 1 check (units >= 0),
  marked_by  uuid default auth.uid() references profiles (id),
  created_at timestamptz not null default now(),
  unique (event_id, staff_id)
);

-- Ledger. earning rows are marked unpaid, then paid later.
-- advance (upad) and deduction reduce what is due. adjustment is signed.
create table staff_ledger (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references staff (id),
  event_id     uuid references events (id),
  entry_type   ledger_type not null,
  units        numeric,
  rate_paise   bigint,
  amount_paise bigint not null,
  is_paid      boolean not null default false,
  paid_on      date,
  entry_date   date not null default current_date,
  note         text,
  created_by   uuid default auth.uid() references profiles (id),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  check (entry_type = 'adjustment' or amount_paise > 0),
  check (entry_type = 'earning' or (is_paid = false and paid_on is null))
);
create index staff_ledger_staff_idx on staff_ledger (staff_id);
create index staff_ledger_event_idx on staff_ledger (event_id);

-- ---------- Inventory ------------------------------------------------
create table items (
  id         uuid primary key default gen_random_uuid(),
  name_en    text not null,
  name_gu    text,
  name_hi    text,
  kind       item_kind not null default 'storable',
  unit       text not null references units (code),
  min_stock  numeric not null default 0 check (min_stock >= 0),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table recipes (             -- ingredients per 100 plates of a dish
  id          uuid primary key default gen_random_uuid(),
  dish_id     uuid not null references dishes (id) on delete cascade,
  item_id     uuid not null references items (id),
  qty_per_100 numeric not null check (qty_per_100 > 0),
  unique (dish_id, item_id)
);

-- qty is always positive except 'adjustment' (signed).
create table stock_movements (
  id              uuid primary key default gen_random_uuid(),
  item_id         uuid not null references items (id),
  event_id        uuid references events (id),
  move_type       stock_move_type not null,
  qty             numeric not null,
  unit_cost_paise bigint check (unit_cost_paise >= 0),
  vendor_id       uuid references vendors (id),
  move_date       date not null default current_date,
  note            text,
  created_by      uuid default auth.uid() references profiles (id),
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  check (move_type = 'adjustment' or qty > 0)
);
create index stock_movements_item_idx on stock_movements (item_id);

create table equipment (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  total_qty  int not null default 0 check (total_qty >= 0),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table equipment_movements (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references equipment (id),
  event_id     uuid references events (id),
  move_type    equip_move_type not null,
  qty          int not null check (qty > 0),
  move_date    date not null default current_date,
  note         text,
  created_by   uuid default auth.uid() references profiles (id),
  created_at   timestamptz not null default now()
);

-- ---------- Audit log -----------------------------------------------
create table audit_log (
  id         bigint generated always as identity primary key,
  table_name text not null,
  record_id  uuid,
  action     text not null,
  old_data   jsonb,
  new_data   jsonb,
  user_id    uuid,
  at         timestamptz not null default now()
);
create index audit_log_record_idx on audit_log (table_name, record_id);

create or replace function public.audit_row()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, user_id)
  values (
    tg_table_name,
    coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id')::uuid,
    tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end,
    auth.uid()
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'clients','events','event_dishes','event_extras','event_payments','dishes',
    'vendors','expenses','vendor_payments','staff','staff_ledger',
    'stock_movements','equipment_movements','pricing_rules'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on %I
         for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- ---------- Triggers: updated_at and manual status guard -------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'clients','events','dishes','vendors','expenses','staff','items'
  ] loop
    execute format(
      'create trigger %I before update on %I
         for each row execute function public.set_updated_at()', t || '_updated', t);
  end loop;
end $$;

-- Status is fully manual and only the owner may set or change it.
-- (Direct SQL / service role, where auth.uid() is null, is allowed.)
create or replace function public.guard_event_status()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and coalesce(public.current_app_role()::text, '') <> 'owner' then
    if tg_op = 'INSERT' and new.status <> 'enquiry' then
      raise exception 'Only the owner can set order status';
    elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
      raise exception 'Only the owner can change order status';
    end if;
  end if;
  return new;
end $$;

create trigger events_status_guard
  before insert or update on events
  for each row execute function public.guard_event_status();

-- ---------- Views ----------------------------------------------------
-- Money views check the role inside, so they are safe even though they
-- run with the view owner's rights.

create view event_financials as
select
  e.id as event_id, e.bill_no, e.title, e.event_date, e.status, e.client_id,
  coalesce(l.total, 0)                                         as menu_total_paise,
  coalesce(x.total, 0)                                         as extras_paise,
  e.discount_paise,
  coalesce(l.total, 0) + coalesce(x.total, 0) - e.discount_paise as bill_total_paise,
  coalesce(p.total, 0)                                         as received_paise,
  coalesce(l.total, 0) + coalesce(x.total, 0) - e.discount_paise
    - coalesce(p.total, 0)                                     as due_paise,
  coalesce(ex.total, 0)                                        as expenses_paise,
  coalesce(st.total, 0)                                        as staff_cost_paise,
  coalesce(l.total, 0) + coalesce(x.total, 0) - e.discount_paise
    - coalesce(ex.total, 0) - coalesce(st.total, 0)            as profit_paise
from events e
left join lateral (select sum(line_total_paise) total from event_dishes where event_id = e.id) l on true
left join lateral (select sum(amount_paise) total from event_extras where event_id = e.id) x on true
left join lateral (select sum(amount_paise) total from event_payments
                   where event_id = e.id and deleted_at is null) p on true
left join lateral (select sum(amount_paise) total from expenses
                   where event_id = e.id and deleted_at is null) ex on true
left join lateral (select sum(amount_paise) total from staff_ledger
                   where event_id = e.id and entry_type = 'earning' and deleted_at is null) st on true
where e.deleted_at is null
  and public.current_app_role() in ('owner', 'manager', 'accountant');

create view monthly_pnl as
with ev as (
  select date_trunc('month', event_date)::date as month,
         sum(bill_total_paise) as revenue_paise,
         sum(expenses_paise + staff_cost_paise) as event_cost_paise
  from event_financials group by 1
), oh as (
  select date_trunc('month', paid_on)::date as month,
         sum(amount_paise) as overhead_paise
  from expenses where event_id is null and deleted_at is null group by 1
)
select coalesce(ev.month, oh.month) as month,
       coalesce(ev.revenue_paise, 0)    as revenue_paise,
       coalesce(ev.event_cost_paise, 0) as event_cost_paise,
       coalesce(oh.overhead_paise, 0)   as overhead_paise,
       coalesce(ev.revenue_paise, 0) - coalesce(ev.event_cost_paise, 0)
         - coalesce(oh.overhead_paise, 0) as profit_paise
from ev full join oh on ev.month = oh.month
where public.current_app_role() in ('owner', 'manager', 'accountant');

create view staff_balances as
select
  s.id as staff_id, s.name,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and not l.is_paid), 0) as unpaid_earnings_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and l.is_paid), 0)     as paid_earnings_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'advance'), 0)                   as advances_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'deduction'), 0)                 as deductions_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'adjustment'), 0)                as adjustments_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and not l.is_paid), 0)
    + coalesce(sum(l.amount_paise) filter (where l.entry_type = 'adjustment'), 0)
    - coalesce(sum(l.amount_paise) filter (where l.entry_type = 'advance'), 0)
    - coalesce(sum(l.amount_paise) filter (where l.entry_type = 'deduction'), 0)             as net_due_paise
from staff s
left join staff_ledger l on l.staff_id = s.id and l.deleted_at is null
where public.current_app_role() in ('owner', 'manager', 'accountant')
group by s.id, s.name;

create view vendor_balances as
select
  v.id as vendor_id, v.name,
  coalesce((select sum(amount_paise) from expenses
            where vendor_id = v.id and mode = 'credit' and deleted_at is null), 0) as credit_purchases_paise,
  coalesce((select sum(amount_paise) from vendor_payments
            where vendor_id = v.id and deleted_at is null), 0)                      as paid_paise,
  coalesce((select sum(amount_paise) from expenses
            where vendor_id = v.id and mode = 'credit' and deleted_at is null), 0)
  - coalesce((select sum(amount_paise) from vendor_payments
              where vendor_id = v.id and deleted_at is null), 0)                    as payable_paise
from vendors v
where v.deleted_at is null
  and public.current_app_role() in ('owner', 'manager', 'accountant');

-- Stock levels (quantities only, no cost): visible to all roles.
create view stock_balance as
with b as (
  select i.id as item_id, i.name_en, i.name_gu, i.kind, i.unit, i.min_stock,
         coalesce(sum(case sm.move_type
           when 'purchase'   then  sm.qty
           when 'return'     then  sm.qty
           when 'adjustment' then  sm.qty
           when 'issue'      then -sm.qty
           when 'wastage'    then -sm.qty
         end), 0) as balance
  from items i
  left join stock_movements sm on sm.item_id = i.id and sm.deleted_at is null
  where i.active
  group by i.id
)
select *, balance < min_stock as low_stock
from b
where public.current_app_role() is not null;

create view equipment_status as
select
  q.id as equipment_id, q.name, q.total_qty,
  coalesce(sum(m.qty) filter (where m.move_type = 'issue'), 0)
    - coalesce(sum(m.qty) filter (where m.move_type in ('return', 'loss', 'damage')), 0) as out_now,
  coalesce(sum(m.qty) filter (where m.move_type = 'loss'), 0)   as lost,
  coalesce(sum(m.qty) filter (where m.move_type = 'damage'), 0) as damaged,
  q.total_qty
    - (coalesce(sum(m.qty) filter (where m.move_type = 'issue'), 0)
       - coalesce(sum(m.qty) filter (where m.move_type in ('return', 'loss', 'damage')), 0))
    - coalesce(sum(m.qty) filter (where m.move_type = 'loss'), 0)
    - coalesce(sum(m.qty) filter (where m.move_type = 'damage'), 0) as available
from equipment q
left join equipment_movements m on m.equipment_id = q.id
where q.active and public.current_app_role() is not null
group by q.id;

-- Ingredients to buy for an event, from recipes (per 100 plates).
create view event_ingredient_estimate as
select ed.event_id, r.item_id, i.name_en, i.unit,
       sum(ed.quantity / 100.0 * r.qty_per_100) as estimated_qty
from event_dishes ed
join recipes r on r.dish_id = ed.dish_id
join items i on i.id = r.item_id
where ed.pricing_mode not in ('uchak_per_event', 'lump_sum')
  and public.current_app_role() in ('owner', 'manager', 'accountant', 'supervisor')
group by ed.event_id, r.item_id, i.name_en, i.unit;

-- Money-free views for supervisors.
create view supervisor_events as
select id, title, event_type, event_date, event_time, venue, status,
       est_guests, final_guests
from events
where deleted_at is null
  and public.current_app_role() in ('owner', 'manager', 'supervisor');

create view supervisor_menu as
select ed.event_id, ed.dish_id, coalesce(d.name_en, ed.dish_name) as dish_name,
       d.name_gu, ed.quantity
from event_dishes ed
left join dishes d on d.id = ed.dish_id
where public.current_app_role() in ('owner', 'manager', 'supervisor');

create view staff_public as
select id, name, staff_type, active
from staff
where public.current_app_role() is not null;

-- ---------- Row Level Security --------------------------------------
alter table profiles enable row level security;
create policy profiles_self_read on profiles for select to authenticated
  using (id = auth.uid() or public.current_app_role() = 'owner');
create policy profiles_owner_write on profiles for all to authenticated
  using (public.current_app_role() = 'owner')
  with check (public.current_app_role() = 'owner');

alter table audit_log enable row level security;
create policy audit_read on audit_log for select to authenticated
  using (public.current_app_role() in ('owner', 'manager'));

-- Settings tables: everyone reads, owner writes.
do $$
declare t text;
begin
  foreach t in array array['units', 'expense_categories', 'business_settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select to authenticated
                    using (public.current_app_role() is not null)', t || '_read', t);
    execute format('create policy %I on %I for all to authenticated
                    using (public.current_app_role() = ''owner'')
                    with check (public.current_app_role() = ''owner'')', t || '_owner', t);
  end loop;
end $$;

-- Business tables: owner = everything, manager = read/insert/update,
-- accountant = read.
do $$
declare t text;
begin
  foreach t in array array[
    'clients','events','event_dishes','event_extras','event_payments','dishes',
    'recipes','vendors','expenses','vendor_payments','staff','attendance',
    'staff_ledger','items','stock_movements','equipment','equipment_movements',
    'pricing_rules'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for all to authenticated
                    using (public.current_app_role() = ''owner'')
                    with check (public.current_app_role() = ''owner'')', t || '_owner', t);
    execute format('create policy %I on %I for select to authenticated
                    using (public.current_app_role() in (''manager'', ''accountant''))', t || '_read', t);
    execute format('create policy %I on %I for insert to authenticated
                    with check (public.current_app_role() = ''manager'')', t || '_mgr_ins', t);
    execute format('create policy %I on %I for update to authenticated
                    using (public.current_app_role() = ''manager'')
                    with check (public.current_app_role() = ''manager'')', t || '_mgr_upd', t);
  end loop;
end $$;

-- Manager may remove child lines (history is kept in audit_log).
do $$
declare t text;
begin
  foreach t in array array['event_dishes','event_extras','recipes','attendance'] loop
    execute format('create policy %I on %I for delete to authenticated
                    using (public.current_app_role() = ''manager'')', t || '_mgr_del', t);
  end loop;
end $$;

-- Accountant may record money entries.
do $$
declare t text;
begin
  foreach t in array array['expenses','vendor_payments','event_payments','staff_ledger','vendors'] loop
    execute format('create policy %I on %I for insert to authenticated
                    with check (public.current_app_role() = ''accountant'')', t || '_acc_ins', t);
    execute format('create policy %I on %I for update to authenticated
                    using (public.current_app_role() = ''accountant'')
                    with check (public.current_app_role() = ''accountant'')', t || '_acc_upd', t);
  end loop;
end $$;

-- Supervisor: own entries only, no profit or cost data.
create policy expenses_sup_ins on expenses for insert to authenticated
  with check (public.current_app_role() = 'supervisor' and created_by = auth.uid());
create policy expenses_sup_read on expenses for select to authenticated
  using (public.current_app_role() = 'supervisor' and created_by = auth.uid());

create policy stock_sup_ins on stock_movements for insert to authenticated
  with check (public.current_app_role() = 'supervisor' and created_by = auth.uid()
              and move_type in ('issue', 'return', 'wastage'));
create policy stock_sup_read on stock_movements for select to authenticated
  using (public.current_app_role() = 'supervisor' and created_by = auth.uid());

create policy attendance_sup_all on attendance for all to authenticated
  using (public.current_app_role() = 'supervisor')
  with check (public.current_app_role() = 'supervisor');

create policy equip_move_sup_ins on equipment_movements for insert to authenticated
  with check (public.current_app_role() = 'supervisor' and created_by = auth.uid());
create policy equip_move_sup_read on equipment_movements for select to authenticated
  using (public.current_app_role() = 'supervisor' and created_by = auth.uid());

create policy items_sup_read on items for select to authenticated
  using (public.current_app_role() = 'supervisor');
create policy equipment_sup_read on equipment for select to authenticated
  using (public.current_app_role() = 'supervisor');
create policy vendors_sup_read on vendors for select to authenticated
  using (public.current_app_role() = 'supervisor');

-- ---------- Receipt photos (Supabase Storage) ------------------------
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.current_app_role() is not null);
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.current_app_role() is not null);
create policy receipts_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.current_app_role() in ('owner', 'manager'));

-- ---------- Example: uchak check -------------------------------------
-- 100 guests x Rs 50 per dish = Rs 5,000
--   select public.calc_line_total('uchak_per_dish', 100, 5000, null, null);  -- 500000 paise
-- 100 guests, batch of 50, Rs 2,000 per batch = Rs 4,000
--   select public.calc_line_total('uchak_per_batch', 100, 200000, 50, null); -- 400000 paise