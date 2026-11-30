-- =====================================================================
-- 0005: staff settlement
--
-- Why: in 0001 an advance (upad) or deduction reduced "net due" forever,
-- even after the staff member was paid. Fix: advances, deductions and
-- adjustments get the same paid/settled marker that earnings already have.
--
--   is_paid = false  -> still open (earning not paid yet, advance not yet
--                       recovered, deduction not yet applied)
--   is_paid = true   -> settled on paid_on
--
-- settlement_id groups every row settled together in one payout, so one
-- payment can cover earnings from 2-3 orders and can be undone as a unit.
--
-- Payout amount = open earnings + open adjustments
--                 - open advances - open deductions.
-- =====================================================================

-- Drop the old rule that only earnings may be marked paid.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.staff_ledger'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%is_paid%'
  loop
    execute format('alter table public.staff_ledger drop constraint %I', c);
  end loop;
end $$;

alter table staff_ledger
  add constraint staff_ledger_paid_date_check
  check (is_paid or paid_on is null);

alter table staff_ledger add column settlement_id uuid;
create index staff_ledger_settlement_idx on staff_ledger (settlement_id);

-- Same columns as before, new meaning: only OPEN rows count.
create or replace view staff_balances as
select
  s.id as staff_id, s.name,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and not l.is_paid), 0) as unpaid_earnings_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and l.is_paid), 0)     as paid_earnings_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'advance' and not l.is_paid), 0)    as advances_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'deduction' and not l.is_paid), 0)   as deductions_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'adjustment' and not l.is_paid), 0)  as adjustments_paise,
  coalesce(sum(l.amount_paise) filter (where l.entry_type = 'earning' and not l.is_paid), 0)
    + coalesce(sum(l.amount_paise) filter (where l.entry_type = 'adjustment' and not l.is_paid), 0)
    - coalesce(sum(l.amount_paise) filter (where l.entry_type = 'advance' and not l.is_paid), 0)
    - coalesce(sum(l.amount_paise) filter (where l.entry_type = 'deduction' and not l.is_paid), 0) as net_due_paise
from staff s
left join staff_ledger l on l.staff_id = s.id and l.deleted_at is null
where public.current_app_role() in ('owner', 'manager', 'accountant')
group by s.id, s.name;