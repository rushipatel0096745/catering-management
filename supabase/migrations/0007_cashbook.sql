-- =====================================================================
-- 0007: cash book
--
-- One list of every rupee that came in or went out, with the payment mode
-- (cash / online / cheque), built from the tables you already fill in:
--   money IN : client payments (event_payments), manual entries
--   money OUT: expenses paid now (credit purchases are NOT cash out),
--              vendor payments (this is when udhar is paid),
--              staff advances (when given), staff payouts (when settled),
--              manual entries (owner drawing, bank deposit, etc.)
--
-- Accounts: "cash" = cash. "bank" = online + cheque.
-- Opening balances are set once in business_settings.
-- =====================================================================

-- Staff cash movements need a payment mode.
--   cash_mode    : how an advance (upad) was given
--   settled_mode : how a settlement payout was paid
alter table staff_ledger
  add column cash_mode    pay_mode not null default 'cash',
  add column settled_mode pay_mode;

-- Opening balances (owner edits these in Settings).
alter table business_settings
  add column books_start_date   date,
  add column opening_cash_paise bigint not null default 0,
  add column opening_bank_paise bigint not null default 0;

-- Manual cash entries: owner drawings, capital added, bank deposit or
-- withdrawal, anything not covered by orders, expenses, vendors or staff.
create table cash_entries (
  id           uuid primary key default gen_random_uuid(),
  entry_date   date not null default current_date,
  direction    text not null check (direction in ('in', 'out')),
  mode         pay_mode not null default 'cash',
  amount_paise bigint not null check (amount_paise > 0),
  category     text,
  note         text,
  created_by   uuid default auth.uid() references profiles (id),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index cash_entries_date_idx on cash_entries (entry_date);

create trigger cash_entries_audit
  after insert or update or delete on cash_entries
  for each row execute function public.audit_row();

alter table cash_entries enable row level security;
create policy cash_entries_owner on cash_entries for all to authenticated
  using (public.current_app_role() = 'owner')
  with check (public.current_app_role() = 'owner');
create policy cash_entries_read on cash_entries for select to authenticated
  using (public.current_app_role() in ('manager', 'accountant'));
create policy cash_entries_acc_ins on cash_entries for insert to authenticated
  with check (public.current_app_role() = 'accountant');
create policy cash_entries_acc_upd on cash_entries for update to authenticated
  using (public.current_app_role() = 'accountant')
  with check (public.current_app_role() = 'accountant');

-- The cash book.
create view cash_book as
select u.*,
       case when u.mode = 'cash' then 'cash' else 'bank' end as account
from (
  -- IN: client payments
  select p.paid_on as entry_date, 'in'::text as direction, p.mode as mode,
         p.amount_paise, 'client_payment'::text as source, p.event_id as ref_id,
         coalesce(ev.title, 'Order #' || ev.bill_no) as label, p.note
  from event_payments p
  join events ev on ev.id = p.event_id
  where p.deleted_at is null

  union all
  -- OUT: expenses paid now (credit is not cash out)
  select e.paid_on, 'out'::text, e.mode::text::pay_mode,
         e.amount_paise, 'expense'::text, e.id,
         coalesce(c.name, 'Expense') || coalesce(' - ' || v.name, ''),
         e.description
  from expenses e
  left join expense_categories c on c.id = e.category_id
  left join vendors v on v.id = e.vendor_id
  where e.deleted_at is null and e.mode <> 'credit'

  union all
  -- OUT: payments to vendors (settles udhar)
  select vp.paid_on, 'out'::text, vp.mode,
         vp.amount_paise, 'vendor_payment'::text, vp.id,
         'Vendor payment - ' || v.name, vp.note
  from vendor_payments vp
  join vendors v on v.id = vp.vendor_id
  where vp.deleted_at is null

  union all
  -- OUT: staff advances (upad), on the day given
  select l.entry_date, 'out'::text, l.cash_mode,
         l.amount_paise, 'staff_advance'::text, l.id,
         'Advance - ' || s.name, l.note
  from staff_ledger l
  join staff s on s.id = l.staff_id
  where l.entry_type = 'advance' and l.deleted_at is null

  union all
  -- OUT: staff payouts, one row per settlement (net of advances and deductions)
  select max(l.paid_on), 'out'::text,
         coalesce(max(l.settled_mode::text), 'cash')::pay_mode,
         sum(case l.entry_type
               when 'earning'    then  l.amount_paise
               when 'adjustment' then  l.amount_paise
               when 'advance'    then -l.amount_paise
               when 'deduction'  then -l.amount_paise
             end)::bigint,
         'staff_payout'::text, l.settlement_id,
         'Payout - ' || min(s.name), null::text
  from staff_ledger l
  join staff s on s.id = l.staff_id
  where l.settlement_id is not null and l.deleted_at is null
  group by l.settlement_id
  having sum(case l.entry_type
               when 'earning'    then  l.amount_paise
               when 'adjustment' then  l.amount_paise
               when 'advance'    then -l.amount_paise
               when 'deduction'  then -l.amount_paise
             end) > 0

  union all
  -- IN / OUT: manual entries
  select ce.entry_date, ce.direction, ce.mode,
         ce.amount_paise, 'manual'::text, ce.id,
         coalesce(ce.category, 'Manual entry'), ce.note
  from cash_entries ce
  where ce.deleted_at is null
) u
where public.current_app_role() in ('owner', 'manager', 'accountant');

-- Balances at the START of p_date (before any entry dated p_date).
-- Uses the opening balances and counts entries from books_start_date.
create or replace function public.cash_book_opening(p_date date)
returns table (cash_paise bigint, bank_paise bigint)
language plpgsql stable security definer
set search_path = public
as $$
begin
  if coalesce(public.current_app_role()::text, '') not in ('owner', 'manager', 'accountant') then
    raise exception 'Not allowed';
  end if;

  return query
  select
    (s.opening_cash_paise + coalesce(sum(
       case when b.account = 'cash'
            then case b.direction when 'in' then b.amount_paise else -b.amount_paise end
       end), 0))::bigint,
    (s.opening_bank_paise + coalesce(sum(
       case when b.account = 'bank'
            then case b.direction when 'in' then b.amount_paise else -b.amount_paise end
       end), 0))::bigint
  from business_settings s
  left join public.cash_book b
    on b.entry_date >= coalesce(s.books_start_date, date '1900-01-01')
   and b.entry_date <  p_date
  group by s.opening_cash_paise, s.opening_bank_paise;
end $$;