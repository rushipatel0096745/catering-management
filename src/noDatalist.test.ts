import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('no <datalist> or list= anywhere in src', () => {
  it('has zero <datalist or list= occurrences', () => {
    const srcDir = path.join(process.cwd(), 'src');
    const matches: string[] = [];
    for (const file of walk(srcDir)) {
      const text = fs.readFileSync(file, 'utf8');
      if (/<datalist\b/i.test(text) || /\blist\s*=\s*["'{]/i.test(text)) {
        matches.push(path.relative(process.cwd(), file));
      }
    }
    expect(matches).toEqual([]);
  });
});
