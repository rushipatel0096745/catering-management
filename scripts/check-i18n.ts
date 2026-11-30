import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const LOCALES = ['en', 'gu', 'hi'] as const;

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'locales') continue;
      walk(full, files);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function flatten(obj: Record<string, unknown>, prefix = '', out = new Set<string>()): Set<string> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v as Record<string, unknown>, key, out);
    } else {
      out.add(key);
    }
  }
  return out;
}

const usedKeys = new Set<string>();
const dynamicHits: string[] = [];

// Match static t('key'), i18n.t('key'), labelKey: 'key', titleKey: 'key', i18nKey="key"
const STATIC_RE =
  /(?:\b(?:t|i18n\.t)\s*\(\s*['"]([a-zA-Z0-9_.-]+)['"]|\b(?:labelKey|titleKey|authMessageKey)\s*[:=]\s*['"]([a-zA-Z0-9_.-]+)['"]|\bi18nKey\s*=\s*(?:\{\s*['"]([a-zA-Z0-9_.-]+)['"]\s*\}|['"]([a-zA-Z0-9_.-]+)['"]))/g;
const DYNAMIC_RE = /\bt\s*\(\s*`[^`]*\$\{/g;

for (const file of walk(SRC_DIR)) {
  const text = fs.readFileSync(file, 'utf8');
  let m: RegExpExecArray | null;
  STATIC_RE.lastIndex = 0;
  while ((m = STATIC_RE.exec(text)) !== null) {
    const key = m[1] || m[2] || m[3] || m[4];
    if (key && key.includes('.')) {
      usedKeys.add(key);
    }
  }
  if (DYNAMIC_RE.test(text)) {
    dynamicHits.push(path.relative(ROOT, file));
  }
}

const localeMaps = new Map<string, Set<string>>();
for (const lang of LOCALES) {
  const raw = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'locales', `${lang}.json`), 'utf8'));
  localeMaps.set(lang, flatten(raw));
}

let missingCount = 0;
for (const key of Array.from(usedKeys).sort()) {
  for (const lang of LOCALES) {
    if (!localeMaps.get(lang)!.has(key)) {
      console.error(`MISSING [${lang}]: ${key}`);
      missingCount++;
    }
  }
}

const enKeys = localeMaps.get('en')!;
const unused = Array.from(enKeys).filter((k) => !usedKeys.has(k));
if (unused.length > 0) {
  console.warn(`INFO: ${unused.length} unused key(s) in en.json (warning only).`);
}

if (dynamicHits.length > 0) {
  console.warn(`WARN: Dynamic t(\`...\`) calls in: ${dynamicHits.join(', ')}`);
}

if (missingCount > 0) {
  console.error(`\ncheck:i18n failed with ${missingCount} missing translation(s).`);
  process.exit(1);
}

console.log(`check:i18n passed (${usedKeys.size} static keys verified across en, gu, hi).`);
