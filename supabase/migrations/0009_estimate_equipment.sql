-- =====================================================================
-- 0009: planned vs actual ingredients, per-event equipment
--
-- event_ingredient_compare
--   planned_qty : from recipes (per 100 plates), including the dishes
--                 inside per-plate lines (event_ingredient_estimate)
--   issued_qty  : stock issued to the event minus returns
--   wasted_qty  : wastage recorded against the event
--   variance_qty: issued - planned (positive = used more than planned)
--   issued_cost_paise: hidden (null) for supervisors
--   Items issued but not in any recipe also appear (planned 0).
--
-- event_equipment_out
--   Per event and equipment: issued, returned, lost, damaged, outstanding.
-- =====================================================================

create view event_ingredient_compare as
with plan as (
  select event_id, item_id, sum(estimated_qty) as planned_qty
  from event_ingredient_estimate
  group by event_id, item_id
), act as (
  select m.event_id, m.item_id,
         sum(case m.move_type when 'issue' then m.qty when 'return' then -m.qty end)
           as issued_qty,
         coalesce(sum(m.qty) filter (where m.move_type = 'wastage'), 0) as wasted_qty,
         round(sum(case m.move_type
                     when 'issue'  then  m.qty
                     when 'return' then -m.qty
                   end * coalesce(m.unit_cost_paise, 0))) as issued_cost
  from stock_movements m
  where m.event_id is not null
    and m.deleted_at is null
    and m.move_type in ('issue', 'return', 'wastage')
  group by m.event_id, m.item_id
)
select
  coalesce(p.event_id, a.event_id) as event_id,
  coalesce(p.item_id,  a.item_id)  as item_id,
  i.name_en, i.name_gu, i.unit,
  coalesce(p.planned_qty, 0)       as planned_qty,
  coalesce(a.issued_qty, 0)        as issued_qty,
  coalesce(a.wasted_qty, 0)        as wasted_qty,
  coalesce(a.issued_qty, 0) - coalesce(p.planned_qty, 0) as variance_qty,
  case when public.current_app_role() = 'supervisor'
       then null else a.issued_cost end as issued_cost_paise
from plan p
full join act a on a.event_id = p.event_id and a.item_id = p.item_id
join items i on i.id = coalesce(p.item_id, a.item_id)
where public.current_app_role() in ('owner', 'manager', 'accountant', 'supervisor');

create view event_equipment_out as
select
  m.event_id, m.equipment_id, q.name,
  coalesce(sum(m.qty) filter (where m.move_type = 'issue'), 0)  as issued,
  coalesce(sum(m.qty) filter (where m.move_type = 'return'), 0) as returned,
  coalesce(sum(m.qty) filter (where m.move_type = 'loss'), 0)   as lost,
  coalesce(sum(m.qty) filter (where m.move_type = 'damage'), 0) as damaged,
  coalesce(sum(m.qty) filter (where m.move_type = 'issue'), 0)
    - coalesce(sum(m.qty) filter (where m.move_type in ('return', 'loss', 'damage')), 0)
    as outstanding
from equipment_movements m
join equipment q on q.id = m.equipment_id
where m.event_id is not null
  and public.current_app_role() is not null
group by m.event_id, m.equipment_id, q.name;

-- Managers may correct a wrong equipment entry (the audit log keeps it).
create policy equipment_movements_mgr_del on equipment_movements
  for delete to authenticated
  using (public.current_app_role() = 'manager');