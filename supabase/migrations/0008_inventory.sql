-- =====================================================================
-- 0008: inventory
--
-- COSTING RULE (important)
--   * Buying stock is not a cost. It adds stock (an asset) and cash goes
--     out (the cash book still shows it, because the purchase is saved as
--     an expense).
--   * The cost is recognised when stock is USED: issue to an event (event
--     cost), issue with no event or wastage (overhead). Returns reduce it.
--   * Issued stock is valued at the weighted average purchase price of that
--     item at the time of issue (stored on the movement, so history does
--     not change later).
--   * Perishables bought for one event: the purchase screen can issue them
--     to that event in the same step.
--   * Expenses that are stock purchases are flagged is_stock_purchase and
--     are excluded from event cost and overhead (otherwise they would be
--     counted twice).
-- =====================================================================

alter table expenses
  add column is_stock_purchase boolean not null default false;

alter table stock_movements
  add column expense_id uuid references expenses (id);
create index stock_movements_expense_idx on stock_movements (expense_id);

-- Items can be bought in other units (mann, oil tin, dozen...).
-- Quantities are always STORED in the item's base unit (items.unit).
create table item_unit_conversions (
  id      uuid primary key default gen_random_uuid(),
  item_id uuid not null references items (id) on delete cascade,
  unit    text not null references units (code),
  factor  numeric not null check (factor > 0),   -- 1 of this unit = factor base units
  unique (item_id, unit)
);

alter table item_unit_conversions enable row level security;
create policy iuc_owner on item_unit_conversions for all to authenticated
  using (public.current_app_role() = 'owner')
  with check (public.current_app_role() = 'owner');
create policy iuc_read on item_unit_conversions for select to authenticated
  using (public.current_app_role() in ('manager', 'accountant', 'supervisor'));
create policy iuc_mgr_ins on item_unit_conversions for insert to authenticated
  with check (public.current_app_role() = 'manager');
create policy iuc_mgr_upd on item_unit_conversions for update to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');
create policy iuc_mgr_del on item_unit_conversions for delete to authenticated
  using (public.current_app_role() = 'manager');

-- Weighted average purchase price per base unit (paise).
create or replace function public.item_avg_cost(p_item uuid)
returns bigint
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    round(sum(qty * unit_cost_paise) / nullif(sum(qty), 0))::bigint, 0)
  from stock_movements
  where item_id = p_item
    and move_type = 'purchase'
    and unit_cost_paise is not null
    and deleted_at is null
$$;

-- Value issues, returns and wastage at the current average price.
create or replace function public.set_stock_movement_cost()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.move_type in ('issue', 'return', 'wastage') and new.unit_cost_paise is null then
    new.unit_cost_paise := public.item_avg_cost(new.item_id);
  end if;
  return new;
end $$;

create trigger stock_movements_cost
  before insert on stock_movements
  for each row execute function public.set_stock_movement_cost();

-- Supervisors: may add purchases too, but must not read costs.
-- They read their own history through a view without cost columns.
-- (Insert without returning rows: they have no select policy on the table.)
drop policy if exists stock_sup_ins  on stock_movements;
drop policy if exists stock_sup_read on stock_movements;
create policy stock_sup_ins on stock_movements for insert to authenticated
  with check (public.current_app_role() = 'supervisor' and created_by = auth.uid()
              and move_type in ('purchase', 'issue', 'return', 'wastage'));

create view supervisor_stock_movements as
select id, item_id, event_id, move_type, qty, move_date, note, created_at
from stock_movements
where deleted_at is null
  and created_by = auth.uid()
  and public.current_app_role() in ('owner', 'manager', 'supervisor');

-- Stock value and average price (no supervisors).
create view stock_value as
select b.item_id, b.name_en, b.name_gu, b.kind, b.unit, b.balance,
       public.item_avg_cost(b.item_id) as avg_cost_paise,
       round(b.balance * public.item_avg_cost(b.item_id))::bigint as value_paise
from stock_balance b
where public.current_app_role() in ('owner', 'manager', 'accountant');

-- Purchase prices per item and vendor, newest first.
create view item_price_history as
select m.item_id, i.name_en, i.unit, m.vendor_id, v.name as vendor_name,
       m.move_date, m.qty, m.unit_cost_paise
from stock_movements m
join items i on i.id = m.item_id
left join vendors v on v.id = m.vendor_id
where m.move_type = 'purchase'
  and m.unit_cost_paise is not null
  and m.deleted_at is null
  and public.current_app_role() in ('owner', 'manager', 'accountant');

-- Event costs now include stock used. Same columns as before, with
-- stock_cost_paise added at the end. Stock-purchase expenses are excluded.
create or replace view event_financials as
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
    - coalesce(ex.total, 0) - coalesce(st.total, 0) - coalesce(sk.total, 0) as profit_paise,
  coalesce(sk.total, 0)                                        as stock_cost_paise
from events e
left join lateral (select sum(line_total_paise) total from event_dishes where event_id = e.id) l on true
left join lateral (select sum(amount_paise) total from event_extras where event_id = e.id) x on true
left join lateral (select sum(amount_paise) total from event_payments
                   where event_id = e.id and deleted_at is null) p on true
left join lateral (select sum(amount_paise) total from expenses
                   where event_id = e.id and deleted_at is null
                     and not is_stock_purchase) ex on true
left join lateral (select sum(amount_paise) total from staff_ledger
                   where event_id = e.id and entry_type = 'earning' and deleted_at is null) st on true
left join lateral (select round(sum(
                     case m.move_type
                       when 'issue'   then  m.qty
                       when 'wastage' then  m.qty
                       when 'return'  then -m.qty
                     end * coalesce(m.unit_cost_paise, 0))) total
                   from stock_movements m
                   where m.event_id = e.id and m.deleted_at is null
                     and m.move_type in ('issue', 'wastage', 'return')) sk on true
where e.deleted_at is null
  and public.current_app_role() in ('owner', 'manager', 'accountant');

-- Monthly P&L on the consumption basis.
create or replace view monthly_pnl as
with ev as (
  select date_trunc('month', event_date)::date as month,
         sum(case when status <> 'cancelled' then bill_total_paise else 0 end) as revenue_paise,
         sum(expenses_paise + staff_cost_paise + stock_cost_paise) as event_cost_paise
  from event_financials group by 1
), oh as (
  select x.month, sum(x.amt) as overhead_paise
  from (
    select date_trunc('month', paid_on)::date as month, amount_paise as amt
    from expenses
    where event_id is null and not is_stock_purchase and deleted_at is null
    union all
    select date_trunc('month', move_date)::date,
           round(case move_type when 'return' then -qty else qty end
                 * coalesce(unit_cost_paise, 0))::bigint
    from stock_movements
    where event_id is null and deleted_at is null
      and move_type in ('issue', 'wastage', 'return')
  ) x
  group by x.month
)
select coalesce(ev.month, oh.month) as month,
       coalesce(ev.revenue_paise, 0)    as revenue_paise,
       coalesce(ev.event_cost_paise, 0) as event_cost_paise,
       coalesce(oh.overhead_paise, 0)   as overhead_paise,
       coalesce(ev.revenue_paise, 0) - coalesce(ev.event_cost_paise, 0)
         - coalesce(oh.overhead_paise, 0) as profit_paise
from ev full join oh on ev.month = oh.month
where public.current_app_role() in ('owner', 'manager', 'accountant');

-- ---------------------------------------------------------------------
-- save_purchase(p jsonb) -> expense id
-- One purchase = one expense (cash book, vendor payable) + one stock
-- purchase movement per line. Optionally issues the items straight to an
-- event (perishables). Runs with the caller's rights, so RLS applies.
--
-- p = {
--   vendor_id, paid_on, mode (cash|online|cheque|credit), category_id,
--   description, receipt_path, event_id, issue_to_event (bool),
--   lines: [ { item_id, qty (in the item's BASE unit), line_total_paise } ]
-- }
-- ---------------------------------------------------------------------
create or replace function public.save_purchase(p jsonb)
returns uuid
language plpgsql security invoker
set search_path = public
as $$
declare
  v_exp    uuid;
  v_total  bigint := 0;
  ln       jsonb;
  v_qty    numeric;
  v_line   bigint;
  v_cost   bigint;
  v_event  uuid := nullif(p->>'event_id', '')::uuid;
  v_issue  boolean := coalesce((p->>'issue_to_event')::boolean, false);
  v_mode   expense_pay_mode := (p->>'mode')::expense_pay_mode;
  v_vendor uuid := nullif(p->>'vendor_id', '')::uuid;
  v_date   date := coalesce(nullif(p->>'paid_on', '')::date, current_date);
begin
  if jsonb_array_length(coalesce(p->'lines', '[]'::jsonb)) = 0 then
    raise exception 'Add at least one item';
  end if;
  if v_mode = 'credit' and v_vendor is null then
    raise exception 'Credit purchases need a vendor';
  end if;
  if v_issue and v_event is null then
    raise exception 'Choose the event to issue to';
  end if;

  for ln in select * from jsonb_array_elements(p->'lines') loop
    v_total := v_total + (ln->>'line_total_paise')::bigint;
  end loop;

  insert into expenses (event_id, category_id, vendor_id, description, amount_paise,
                        mode, paid_on, receipt_path, is_stock_purchase)
  values (case when v_issue then v_event end,
          nullif(p->>'category_id', '')::uuid, v_vendor, p->>'description',
          v_total, v_mode, v_date, nullif(p->>'receipt_path', ''), true)
  returning id into v_exp;

  for ln in select * from jsonb_array_elements(p->'lines') loop
    v_qty  := (ln->>'qty')::numeric;
    v_line := (ln->>'line_total_paise')::bigint;
    if v_qty <= 0 then
      raise exception 'Quantity must be greater than zero';
    end if;
    v_cost := round(v_line / v_qty)::bigint;

    insert into stock_movements (item_id, move_type, qty, unit_cost_paise,
                                 vendor_id, move_date, expense_id)
    values ((ln->>'item_id')::uuid, 'purchase', v_qty, v_cost,
            v_vendor, v_date, v_exp);

    if v_issue then
      insert into stock_movements (item_id, event_id, move_type, qty, unit_cost_paise,
                                   move_date, expense_id)
      values ((ln->>'item_id')::uuid, v_event, 'issue', v_qty, v_cost,
              v_date, v_exp);
    end if;
  end loop;

  return v_exp;
end $$;

-- Delete a purchase: soft-deletes the expense and all its stock movements.
create or replace function public.delete_purchase(p_expense uuid)
returns void
language plpgsql security invoker
set search_path = public
as $$
begin
  update expenses set deleted_at = now()
  where id = p_expense and is_stock_purchase and deleted_at is null;
  update stock_movements set deleted_at = now()
  where expense_id = p_expense and deleted_at is null;
end $$;