# Restoring the catering database from a backup

Use this if the Supabase project is lost, paused for good, or damaged. It also
works as a practice run: **do one restore test into a spare free Supabase
project before you need it.** A backup you have never restored is only a hope.

You need: a computer with PostgreSQL client tools (`pg_restore`, `psql`,
version 17 or newer) and `gpg`, the encrypted backup file, and the backup
passphrase.

## 1. Get the backup

1. GitHub repository > Actions > "Database backup" > pick a run > download the
   artifact (a zip containing `catering-backup-YYYY-MM-DD.tar.gpg`).
2. Decrypt and unpack:

```bash
gpg --output backup.tar --decrypt catering-backup-YYYY-MM-DD.tar.gpg
mkdir restore && tar -C restore -xf backup.tar
ls restore        # public.dump  and  auth.dump
```

## 2. Create the new project

1. Create a new Supabase project (free plan is fine).
2. From **Connect**, copy the **Session pooler** connection string and put the
   database password in it. Call it `NEW_DB_URL`.

## 3. Restore, in this order

Restore the login accounts first, then the app. (The app dump creates a trigger
that would otherwise create duplicate profiles.)

```bash
# 3a. Login accounts (skip if auth.dump is missing: recreate users by hand,
#     and then their ids will not match profiles, see "If auth.dump is missing")
pg_restore --no-owner --no-privileges --data-only -d "$NEW_DB_URL" restore/auth.dump

# 3b. The app: tables, views, functions, policies and all data
pg_restore --no-owner --no-privileges -d "$NEW_DB_URL" restore/public.dump
```

Messages about existing objects or extensions can be ignored. Anything about
missing tables or failed data copies should be looked at.

## 4. Re-create the parts that live outside the app schema

The dump does not include the sign-up trigger or the receipts bucket. Run this
in the new project's SQL editor:

```sql
-- New sign-ups get a profile (first user becomes owner)
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Receipt photos bucket and its access rules
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.current_app_role() is not null);
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.current_app_role() is not null);
create policy receipts_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.current_app_role() in ('owner', 'manager'));
```

## 5. Point the app at the new project

1. Supabase new project > Project Settings > API: copy the URL and anon key.
2. Cloudflare Pages > the project > Settings > Environment variables: update
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then redeploy.
3. New Supabase project > Authentication > URL Configuration: set the Site URL
   to the Cloudflare Pages address. Keep public sign-ups switched off.
4. Update the GitHub secrets `SUPABASE_DB_URL`, `SUPABASE_URL` and
   `SUPABASE_ANON_KEY` so the backup and keep-alive jobs use the new project.

## 6. Check it worked

- Sign in as the owner (the same email and password as before).
- The orders list, a bill, the cash book closing balances and the dashboard dues
  match what you had.
- Add a test expense and delete it.
- Receipt photos: they are **not** in this backup. If you have a receipts
  backup, upload it into the `receipts` bucket keeping the same paths.
  Otherwise old receipts will show as missing; the expense records are fine.

## If auth.dump is missing

Create each person again in Authentication > Users with the same email. Their
new ids will not match the old `profiles` rows. For each person, set their
profile id to the new user id (run once per person, replacing the values):

```sql
update public.profiles
set id = '<new auth user id>'
where id = '<old profile id>';
```

If other tables point at the old ids (`created_by`, `marked_by`), update those
too, or leave them: they only record who entered a row.

## Good habits

- Keep the passphrase in a password manager and on paper at home.
- Download one backup to your own computer every month.
- Settings > Data export (owner) gives an Excel copy of your records as a second,
  readable safety net.
