export type DatePreset =
  | 'this_month'
  | 'last_month'
  | 'last_30_days'
  | 'this_fy'
  | 'last_fy'
  | 'custom';

export interface DateRange {
  from: string;
  to: string;
}

export type AgeBucket = '0_30' | '31_60' | '61_90' | 'over_90';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function monthBounds(year: number, monthIndex0: number): DateRange {
  const start = new Date(year, monthIndex0, 1);
  const end = new Date(year, monthIndex0 + 1, 0);
  return { from: toIsoDate(start), to: toIsoDate(end) };
}

/**
 * Indian financial year runs April 1 to March 31.
 * E.g. 2027-01-15 -> FY 2026-27 (2026-04-01 .. 2027-03-31).
 */
export function getFinancialYearStartYear(ref: Date): number {
  const month = ref.getMonth(); // 0 = Jan, 3 = Apr
  return month >= 3 ? ref.getFullYear() : ref.getFullYear() - 1;
}

export function getPresetDateRange(
  preset: Exclude<DatePreset, 'custom'>,
  refDate: Date = new Date(),
): DateRange {
  const y = refDate.getFullYear();
  const m = refDate.getMonth();

  switch (preset) {
    case 'this_month':
      return monthBounds(y, m);
    case 'last_month': {
      const prev = new Date(y, m - 1, 1);
      return monthBounds(prev.getFullYear(), prev.getMonth());
    }
    case 'last_30_days': {
      const end = new Date(y, m, refDate.getDate());
      const start = new Date(y, m, refDate.getDate() - 29);
      return { from: toIsoDate(start), to: toIsoDate(end) };
    }
    case 'this_fy': {
      const fyStart = getFinancialYearStartYear(refDate);
      return { from: `${fyStart}-04-01`, to: `${fyStart + 1}-03-31` };
    }
    case 'last_fy': {
      const fyStart = getFinancialYearStartYear(refDate) - 1;
      return { from: `${fyStart}-04-01`, to: `${fyStart + 1}-03-31` };
    }
  }
}

export function daysBetween(fromIso: string, toIsoStr: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIsoStr);
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

export function getAgeBucket(ageDays: number): AgeBucket {
  if (ageDays <= 30) return '0_30';
  if (ageDays <= 60) return '31_60';
  if (ageDays <= 90) return '61_90';
  return 'over_90';
}

export function paiseToRupeesNumber(paise: number): number {
  return Number((paise / 100).toFixed(2));
}
