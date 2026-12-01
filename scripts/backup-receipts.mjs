import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const MAX_BYTES = 400 * 1024 * 1024; // 400 MB GitHub free artifact guard
const BUCKET = 'receipts';
const OUT_DIR = path.resolve(process.env.RECEIPTS_OUT_DIR || 'receipts-out');

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function setSkipped(reason) {
  console.warn(`::warning::${reason}`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'skipped=true\n');
  }
}

async function listAll(prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    if (!data || data.length === 0) break;

    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        files.push(...(await listAll(fullPath)));
      } else {
        files.push({ path: fullPath, size: Number(item.metadata?.size ?? 0) });
      }
    }
    if (data.length < 1000) break;
  }
  return files;
}

const files = await listAll();
if (files.length === 0) {
  setSkipped('No receipt files found in bucket; skipping backup.');
  process.exit(0);
}

const listedBytes = files.reduce((sum, f) => sum + f.size, 0);
if (listedBytes > MAX_BYTES) {
  setSkipped(`Receipts total (${(listedBytes / (1024 * 1024)).toFixed(1)} MB) exceeds 400 MB; skipping backup.`);
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
let downloadedBytes = 0;

for (const file of files) {
  const { data, error } = await supabase.storage.from(BUCKET).download(file.path);
  if (error) throw error;
  const buf = Buffer.from(await data.arrayBuffer());
  downloadedBytes += buf.byteLength;
  if (downloadedBytes > MAX_BYTES) {
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
    setSkipped('Downloaded receipts exceed 400 MB; skipping backup.');
    process.exit(0);
  }
  const dest = path.join(OUT_DIR, file.path);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
}

console.log(`Downloaded ${files.length} receipt file(s) (${(downloadedBytes / (1024 * 1024)).toFixed(2)} MB).`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'skipped=false\n');
}
