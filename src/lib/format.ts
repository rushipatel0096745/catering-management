/**
 * Format an ISO date string (YYYY-MM-DD) or Date as DD/MM/YYYY.
 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Format HH:MM(:SS) time as 12-hour readable time or HH:MM.
 */
export function formatTime(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 5);
}

/**
 * Show a database row's name in the active UI language, falling back to English.
 */
export function displayName(
  row: { name_en: string; name_gu?: string | null; name_hi?: string | null } | null | undefined,
  lang: string,
): string {
  if (!row) return '—';
  if (lang === 'gu' && row.name_gu) return row.name_gu;
  if (lang === 'hi' && row.name_hi) return row.name_hi;
  return row.name_en;
}
