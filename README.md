# Catering Management System

In-house web app for a Gujarat catering business (orders, expenses, staff payments, inventory, cash book, and reports). Built with React, Vite, TypeScript, Tailwind CSS, and Supabase on free tiers.

## Development

```bash
npm install
npm run dev
```

Checks:

```bash
npm run check:i18n
npm test
npm run build
```

## Deployment (Cloudflare Pages)

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:**
  - `NODE_VERSION`: `20` (or `24`)
  - `VITE_SUPABASE_URL`: your Supabase project URL
  - `VITE_SUPABASE_ANON_KEY`: your Supabase anon (public) key

Never set `SUPABASE_SERVICE_ROLE_KEY` or any database password in Cloudflare Pages or in any `VITE_*` variable.

## Backups and restore

> **Important:** Keep this GitHub repository **private**. Backup artifacts are encrypted with `gpg` (AES-256), and workflows use repository secrets.

### GitHub Actions secrets

Configure these under **Settings > Secrets and variables > Actions**:

| Secret | Used by | Description |
| --- | --- | --- |
| `SUPABASE_DB_URL` | `backup.yml` | Postgres connection string from the Supabase **Connect** button using the **Session pooler** string (IPv4-compatible, includes password). |
| `BACKUP_PASSPHRASE` | `backup.yml`, `backup-receipts.yml` | Long random passphrase for `gpg` symmetric encryption. Store it in a password manager; backups cannot be decrypted without it. |
| `SUPABASE_URL` | `keepalive.yml`, `backup-receipts.yml` | Supabase project URL (e.g. `https://xxxx.supabase.co`). |
| `SUPABASE_ANON_KEY` | `keepalive.yml` | Supabase anon (public) key used to call `ping()`. |
| `SUPABASE_SERVICE_ROLE_KEY` | `backup-receipts.yml` | Supabase service role key used only to download files from the private `receipts` bucket. Never put this in the frontend or Cloudflare. |

### Running a backup manually

1. Open **Actions** in the GitHub repository.
2. Select **Database backup** (weekly) or **Receipts backup** (monthly).
3. Click **Run workflow**.

### Downloading and decrypting a backup

1. Open the completed workflow run in **Actions** and download the artifact zip (`catering-backup-<run>` or `catering-receipts-<run>`).
2. Unzip it to get `catering-backup-YYYY-MM-DD.tar.gpg` (or `catering-receipts-YYYY-MM-DD.tar.gpg`).
3. Decrypt and extract:

```bash
gpg --output backup.tar --decrypt catering-backup-YYYY-MM-DD.tar.gpg
mkdir restore && tar -C restore -xf backup.tar
```

See [docs/RESTORE.md](docs/RESTORE.md) for full database restore steps and [docs/STAGING.md](docs/STAGING.md) for staging/RLS test setup.
