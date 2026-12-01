import { formatDate, formatTime } from '@/lib/format';
import type { CalendarBlock, EventStatus } from '@/types/database';

export type WeekStart = 0 | 1; // 0 = Sunday, 1 = Monday

export type DayStatusKind = 'available' | 'free' | 'full' | 'overbooked' | 'blocked';

export interface DayStatusResult {
  status: DayStatusKind;
  count: number;
  limit: number;
  blockTitle: string | null;
}

export interface CalendarEventItem {
  id: string;
  bill_no: number | null;
  event_date: string;
  event_time: string | null;
  title: string | null;
  event_type: string | null;
  venue: string | null;
  status: EventStatus;
  est_guests: number | null;
  final_guests: number | null;
  client_name: string | null;
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatIsoParts(year: number, month: number, day: number): string {
  const d = new Date(year, month - 1, day);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function todayIsoLocal(): string {
  const now = new Date();
  return formatIsoParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDaysIso(iso: string, days: number): string {
  const { year, month, day } = parseIsoDate(iso);
  return formatIsoParts(year, month, day + days);
}

export function addMonthsYm(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getWeekday(iso: string): number {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(year, month - 1, day).getDay();
}

export function buildMonthGrid(year: number, month: number, weekStart: WeekStart): string[][] {
  const firstIso = formatIsoParts(year, month, 1);
  const firstDow = getWeekday(firstIso);
  const offset = (firstDow - weekStart + 7) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const startIso = addDaysIso(firstIso, -offset);

  const weeks: string[][] = [];
  for (let i = 0; i < totalCells; i += 7) {
    const week: string[] = [];
    for (let j = 0; j < 7; j++) {
      week.push(addDaysIso(startIso, i + j));
    }
    weeks.push(week);
  }
  return weeks;
}

export function buildWeekDays(anchorIso: string, weekStart: WeekStart): string[] {
  const dow = getWeekday(anchorIso);
  const offset = (dow - weekStart + 7) % 7;
  const startIso = addDaysIso(anchorIso, -offset);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(startIso, i));
}

export function isDateInBlock(
  iso: string,
  block: Pick<CalendarBlock, 'start_date' | 'end_date'>,
): boolean {
  return iso >= block.start_date && iso <= block.end_date;
}

export function findBlockForDate<T extends Pick<CalendarBlock, 'start_date' | 'end_date' | 'title'>>(
  iso: string,
  blocks: T[],
): T | null {
  return blocks.find((b) => isDateInBlock(iso, b)) ?? null;
}

export function getDayStatus(
  nonCancelledCount: number,
  dailyLimit: number,
  block?: Pick<CalendarBlock, 'title'> | null,
): DayStatusResult {
  const limit = Math.max(1, dailyLimit);
  if (block) {
    return { status: 'blocked', count: nonCancelledCount, limit, blockTitle: block.title };
  }
  if (nonCancelledCount === 0) {
    return { status: 'available', count: 0, limit, blockTitle: null };
  }
  if (nonCancelledCount < limit) {
    return { status: 'free', count: nonCancelledCount, limit, blockTitle: null };
  }
  if (nonCancelledCount === limit) {
    return { status: 'full', count: nonCancelledCount, limit, blockTitle: null };
  }
  return { status: 'overbooked', count: nonCancelledCount, limit, blockTitle: null };
}

export function buildWeekShareText(
  weekDays: string[],
  eventsByDate: Map<string, CalendarEventItem[]>,
  labels: {
    header: string;
    empty: string;
    untitled: string;
    guests: (n: number) => string;
  },
): string {
  const lines: string[] = [labels.header];
  let anyEvent = false;

  for (const day of weekDays) {
    const dayEvents = (eventsByDate.get(day) ?? []).filter((e) => e.status !== 'cancelled');
    if (dayEvents.length === 0) continue;
    anyEvent = true;
    lines.push('');
    lines.push(formatDate(day));
    for (const ev of dayEvents) {
      const parts: string[] = [];
      if (ev.event_time) parts.push(formatTime(ev.event_time));
      parts.push(ev.title || ev.client_name || ev.event_type || labels.untitled);
      if (ev.venue) parts.push(ev.venue);
      const guests = ev.final_guests ?? ev.est_guests;
      if (guests != null && guests > 0) parts.push(labels.guests(guests));
      lines.push(`- ${parts.join(' | ')}`);
    }
  }

  if (!anyEvent) {
    lines.push('', labels.empty);
  }
  return lines.join('\n');
}
