# Staging & RLS Check Setup

Never run `npm run check:rls` against the production Supabase project. Use a separate free staging project.

## 1. Create the staging project

1. Create a second free Supabase project (e.g. `catering-staging`).
2. Run all migrations in `supabase/migrations/` in numeric order (`0001_schema.sql` through `0010_ops.sql`) via the Supabase CLI (`supabase link` + `supabase db push`) or the SQL Editor.

## 2. Create the four test users

1. In Supabase Dashboard > **Authentication > Users**, create 4 users (email + password, auto-confirm enabled):
   - `owner@example.com`
   - `manager@example.com`
   - `accountant@example.com`
   - `supervisor@example.com`
2. Set their roles in `public.profiles`:

```sql
update public.profiles set role = 'owner' where id = '<owner-user-id>';
update public.profiles set role = 'manager' where id = '<manager-user-id>';
update public.profiles set role = 'accountant' where id = '<accountant-user-id>';
update public.profiles set role = 'supervisor' where id = '<supervisor-user-id>';
```

## 3. Run the RLS check

Export the staging variables (never commit them) and run:

```bash
export STAGING_SUPABASE_URL="https://<staging-ref>.supabase.co"
export STAGING_SUPABASE_ANON_KEY="<staging-anon-key>"
export RLS_OWNER_EMAIL="owner@example.com"
export RLS_OWNER_PASSWORD="..."
export RLS_MANAGER_EMAIL="manager@example.com"
export RLS_MANAGER_PASSWORD="..."
export RLS_ACCOUNTANT_EMAIL="accountant@example.com"
export RLS_ACCOUNTANT_PASSWORD="..."
export RLS_SUPERVISOR_EMAIL="supervisor@example.com"
export RLS_SUPERVISOR_PASSWORD="..."

npm run check:rls
```

The script refuses to run if `STAGING_SUPABASE_URL` matches `VITE_SUPABASE_URL`.
