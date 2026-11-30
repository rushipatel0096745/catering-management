-- =====================================================================
-- 0006: reporting helpers
--   * monthly_pnl no longer counts revenue from cancelled orders
--     (costs already spent on a cancelled order still count)
--   * report_expense_totals(from, to, group)  - expenses grouped
--   * report_staff_payouts(from, to)          - staff earned / paid / due
-- Both functions check the caller's role inside (owner, manager,
-- accountant only).
-- =====================================================================

create or replace view monthly_pnl as
with ev as (
  select date_trunc('month', event_date)::date as month,
         sum(case when status <> 'cancelled' then bill_total_paise else 0 end) as revenue_paise,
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

-- Expenses grouped by category, vendor, event, payment mode or month.
create or replace function public.report_expense_totals(
  p_from date, p_to date, p_group text
) returns table (grp_key text, label text, total_paise bigint, entries bigint)
language plpgsql stable security definer
set search_path = public
as $$
begin
  if coalesce(public.current_app_role()::text, '') not in ('owner', 'manager', 'accountant') then
    raise exception 'Not allowed';
  end if;
  if p_group not in ('category', 'vendor', 'event', 'mode', 'month') then
    raise exception 'Unknown group: %', p_group;
  end if;

  return query
  select
    case p_group
      when 'category' then coalesce(e.category_id::text, 'none')
      when 'vendor'   then coalesce(e.vendor_id::text, 'none')
      when 'event'    then coalesce(e.event_id::text, 'overhead')
      when 'mode'     then e.mode::text
      else to_char(e.paid_on, 'YYYY-MM')
    end,
    case p_group
      when 'category' then coalesce(c.name, 'Uncategorised')
      when 'vendor'   then coalesce(v.name, 'No vendor')
      when 'event'    then coalesce(ev.title,
                           case when ev.bill_no is not null
                                then 'Order #' || ev.bill_no
                                else 'General overhead' end)
      when 'mode'     then e.mode::text
      else to_char(e.paid_on, 'YYYY-MM')
    end,
    sum(e.amount_paise)::bigint,
    count(*)::bigint
  from expenses e
  left join expense_categories c on c.id = e.category_id
  left join vendors v on v.id = e.vendor_id
  left join events ev on ev.id = e.event_id
  where e.deleted_at is null
    and e.paid_on between p_from and p_to
  group by 1, 2
  order by 3 desc;
end $$;

-- Staff summary for a date range.
-- earned: earnings of events dated in the range
-- paid_out: earnings settled (paid_on) in the range
-- advances_given: advances dated in the range
-- net_due: current open balance (same as staff_balances)
create or replace function public.report_staff_payouts(p_from date, p_to date)
returns table (
  staff_id uuid, name text, earned_paise bigint, paid_out_paise bigint,
  advances_given_paise bigint, net_due_paise bigint
)
language plpgsql stable security definer
set search_path = public
as $$
begin
  if coalesce(public.current_app_role()::text, '') not in ('owner', 'manager', 'accountant') then
    raise exception 'Not allowed';
  end if;

  return query
  select
    s.id, s.name,
    coalesce(sum(l.amount_paise) filter (
      where l.entry_type = 'earning'
        and coalesce(ev.event_date, l.entry_date) between p_from and p_to), 0)::bigint,
    coalesce(sum(l.amount_paise) filter (
      where l.entry_type = 'earning' and l.is_paid
        and l.paid_on between p_from and p_to), 0)::bigint,
    coalesce(sum(l.amount_paise) filter (
      where l.entry_type = 'advance'
        and l.entry_date between p_from and p_to), 0)::bigint,
    coalesce((select b.net_due_paise from public.staff_balances b
              where b.staff_id = s.id), 0)::bigint
  from staff s
  left join staff_ledger l on l.staff_id = s.id and l.deleted_at is null
  left join events ev on ev.id = l.event_id
  group by s.id, s.name
  order by s.name;
end $$;