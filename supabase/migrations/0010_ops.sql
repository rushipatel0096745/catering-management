-- =====================================================================
-- 0010: operations helpers
--   ping()          - tiny public function used by the keep-alive job so the
--                     free Supabase project is not paused for inactivity
--   system_stats()  - owner only: database size and receipt storage size,
--                     shown on the Settings > System page
-- =====================================================================

create or replace function public.ping()
returns timestamptz
language sql stable security definer
set search_path = public
as $$
  select now()
$$;

grant execute on function public.ping() to anon, authenticated;

create or replace function public.system_stats()
returns table (db_size_bytes bigint, storage_bytes bigint, storage_files bigint)
language plpgsql stable security definer
set search_path = public, storage
as $$
begin
  if coalesce(public.current_app_role()::text, '') <> 'owner' then
    raise exception 'Not allowed';
  end if;

  return query
  select
    pg_database_size(current_database())::bigint,
    coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint,
    count(*)::bigint
  from storage.objects o
  where o.bucket_id = 'receipts';
end $$;