-- =====================================================================
-- 0003: dishes included in a per-plate line
-- A per-plate line is a package (for example "Gujarati Thali, Rs 350 per
-- plate"). The dishes inside it are listed here with no price of their own.
-- They show on the bill and the kitchen menu, and feed the ingredient
-- estimate (each included dish is made for every plate in the line).
--
-- After running this, the save_event function from 0002 must also be
-- extended to save these rows (see PROMPT_step3c_plate_dishes.md).
-- =====================================================================

create table event_line_dishes (
  id         uuid primary key default gen_random_uuid(),
  line_id    uuid not null references event_dishes (id) on delete cascade,
  dish_id    uuid references dishes (id),
  dish_name  text,                       -- free text for one-off dishes
  sort_order int not null default 0,
  note       text,
  created_at timestamptz not null default now(),
  check (dish_id is not null or dish_name is not null)
);
create index event_line_dishes_line_idx on event_line_dishes (line_id);

-- Only per-plate lines can have included dishes.
create or replace function public.check_line_is_per_plate()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.event_dishes
    where id = new.line_id and pricing_mode = 'per_plate'
  ) then
    raise exception 'Included dishes can only be added to a per-plate line';
  end if;
  return new;
end $$;

create trigger event_line_dishes_check
  before insert or update on event_line_dishes
  for each row execute function public.check_line_is_per_plate();

create trigger event_line_dishes_audit
  after insert or update or delete on event_line_dishes
  for each row execute function public.audit_row();

-- Row Level Security (same pattern as the other order tables)
alter table event_line_dishes enable row level security;

create policy event_line_dishes_owner on event_line_dishes for all to authenticated
  using (public.current_app_role() = 'owner')
  with check (public.current_app_role() = 'owner');
create policy event_line_dishes_read on event_line_dishes for select to authenticated
  using (public.current_app_role() in ('manager', 'accountant'));
create policy event_line_dishes_mgr_ins on event_line_dishes for insert to authenticated
  with check (public.current_app_role() = 'manager');
create policy event_line_dishes_mgr_upd on event_line_dishes for update to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');
create policy event_line_dishes_mgr_del on event_line_dishes for delete to authenticated
  using (public.current_app_role() = 'manager');

-- Kitchen menu for supervisors: now includes the dishes inside each plate.
-- parent_line_id is null for normal lines and set for included dishes.
create or replace view supervisor_menu as
select ed.event_id, ed.dish_id, coalesce(d.name_en, ed.dish_name) as dish_name,
       d.name_gu, ed.quantity, null::uuid as parent_line_id
from event_dishes ed
left join dishes d on d.id = ed.dish_id
where public.current_app_role() in ('owner', 'manager', 'supervisor')
union all
select ed.event_id, ld.dish_id, coalesce(d.name_en, ld.dish_name),
       d.name_gu, ed.quantity, ed.id
from event_line_dishes ld
join event_dishes ed on ed.id = ld.line_id
left join dishes d on d.id = ld.dish_id
where public.current_app_role() in ('owner', 'manager', 'supervisor');

-- Ingredient estimate: also counts the included dishes of per-plate lines.
create or replace view event_ingredient_estimate as
select s.event_id, s.item_id, s.name_en, s.unit,
       sum(s.est_qty) as estimated_qty
from (
  select ed.event_id, r.item_id, i.name_en, i.unit,
         ed.quantity / 100.0 * r.qty_per_100 as est_qty
  from event_dishes ed
  join recipes r on r.dish_id = ed.dish_id
  join items i on i.id = r.item_id
  where ed.pricing_mode not in ('uchak_per_event', 'lump_sum')
  union all
  select ed.event_id, r.item_id, i.name_en, i.unit,
         ed.quantity / 100.0 * r.qty_per_100
  from event_line_dishes ld
  join event_dishes ed on ed.id = ld.line_id
  join recipes r on r.dish_id = ld.dish_id
  join items i on i.id = r.item_id
) s
where public.current_app_role() in ('owner', 'manager', 'accountant', 'supervisor')
group by s.event_id, s.item_id, s.name_en, s.unit;