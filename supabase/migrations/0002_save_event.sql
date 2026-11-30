-- =====================================================================
-- Atomic event save RPC: save_event(p jsonb) -> uuid
-- Uses SECURITY INVOKER so RLS policies and events_status_guard apply.
-- =====================================================================

create or replace function public.save_event(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_status event_status := nullif(p->>'status', '')::event_status;
begin
  if v_id is null then
    insert into public.events (
      client_id,
      title,
      event_type,
      event_date,
      event_time,
      venue,
      status,
      service_type,
      est_guests,
      final_guests,
      discount_paise,
      notes
    )
    values (
      nullif(p->>'client_id', '')::uuid,
      nullif(p->>'title', ''),
      nullif(p->>'event_type', ''),
      (p->>'event_date')::date,
      nullif(p->>'event_time', '')::time,
      nullif(p->>'venue', ''),
      coalesce(v_status, 'enquiry'::event_status),
      coalesce(nullif(p->>'service_type', '')::service_type, 'full_service'::service_type),
      nullif(p->>'est_guests', '')::int,
      nullif(p->>'final_guests', '')::int,
      coalesce(nullif(p->>'discount_paise', '')::bigint, 0),
      nullif(p->>'notes', '')
    )
    returning id into v_id;
  else
    update public.events
    set
      client_id      = nullif(p->>'client_id', '')::uuid,
      title          = nullif(p->>'title', ''),
      event_type     = nullif(p->>'event_type', ''),
      event_date     = (p->>'event_date')::date,
      event_time     = nullif(p->>'event_time', '')::time,
      venue          = nullif(p->>'venue', ''),
      status         = coalesce(v_status, status),
      service_type   = coalesce(nullif(p->>'service_type', '')::service_type, service_type),
      est_guests     = nullif(p->>'est_guests', '')::int,
      final_guests   = nullif(p->>'final_guests', '')::int,
      discount_paise = coalesce(nullif(p->>'discount_paise', '')::bigint, 0),
      notes          = nullif(p->>'notes', '')
    where id = v_id
      and deleted_at is null;

    if not found then
      raise exception 'Event not found or permission denied';
    end if;

    delete from public.event_dishes where event_id = v_id;
    delete from public.event_extras where event_id = v_id;
  end if;

  if jsonb_typeof(p->'lines') = 'array' and jsonb_array_length(p->'lines') > 0 then
    insert into public.event_dishes (
      event_id,
      dish_id,
      dish_name,
      pricing_mode,
      quantity,
      rate_paise,
      batch_size,
      lump_sum_paise,
      note
    )
    select
      v_id,
      nullif(line->>'dish_id', '')::uuid,
      nullif(line->>'dish_name', ''),
      coalesce(nullif(line->>'pricing_mode', '')::pricing_mode, 'direct'::pricing_mode),
      coalesce(nullif(line->>'quantity', '')::numeric, 0),
      nullif(line->>'rate_paise', '')::bigint,
      nullif(line->>'batch_size', '')::numeric,
      nullif(line->>'lump_sum_paise', '')::bigint,
      nullif(line->>'note', '')
    from jsonb_array_elements(p->'lines') as line;
  end if;

  if jsonb_typeof(p->'extras') = 'array' and jsonb_array_length(p->'extras') > 0 then
    insert into public.event_extras (
      event_id,
      label,
      amount_paise
    )
    select
      v_id,
      extra->>'label',
      (extra->>'amount_paise')::bigint
    from jsonb_array_elements(p->'extras') as extra;
  end if;

  return v_id;
end;
$$;
