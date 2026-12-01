import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  buildMonthGrid,
  buildWeekDays,
  buildWeekShareText,
  formatIsoParts,
  getDayStatus,
  isDateInBlock,
  parseIsoDate,
  type CalendarEventItem,
} from './calendarUtils';

describe('calendarUtils date-only handling', () => {
  it('keeps 2026-12-31 on 31 December without UTC drift', () => {
    const parsed = parseIsoDate('2026-12-31');
    expect(parsed).toEqual({ year: 2026, month: 12, day: 31 });
    expect(formatIsoParts(2026, 12, 31)).toBe('2026-12-31');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('places 2027-03-01 right after February 2027', () => {
    const febGridSun = buildMonthGrid(2027, 2, 0);
    const flatSun = febGridSun.flat();
    expect(flatSun).toContain('2027-02-28');
    expect(flatSun).toContain('2027-03-01');
    expect(flatSun.indexOf('2027-03-01')).toBe(flatSun.indexOf('2027-02-28') + 1);
  });
});

describe('buildMonthGrid', () => {
  it('builds 5-row and 6-row full-week grids for Sunday and Monday starts', () => {
    // Feb 2027 starts on Monday: 5 rows on Sunday start, 4 rows on Monday start
    expect(buildMonthGrid(2027, 2, 0)).toHaveLength(5);
    expect(buildMonthGrid(2027, 2, 1)).toHaveLength(4);

    // May 2026 starts on Friday (31 days): 6 rows on Sunday start, 5 rows on Monday start
    const maySun = buildMonthGrid(2026, 5, 0);
    expect(maySun).toHaveLength(6);
    expect(maySun.every((w) => w.length === 7)).toBe(true);
    expect(maySun[0][0]).toBe('2026-04-26');
    expect(maySun[5][6]).toBe('2026-06-06');

    const mayMon = buildMonthGrid(2026, 5, 1);
    expect(mayMon).toHaveLength(5);
    expect(mayMon[0][0]).toBe('2026-04-27');
    expect(mayMon[4][6]).toBe('2026-05-31');
  });
});

describe('getDayStatus', () => {
  it('handles limit 1 and limit 2 across available, free, full, overbooked, blocked', () => {
    expect(getDayStatus(0, 1).status).toBe('available');
    expect(getDayStatus(1, 1).status).toBe('full');
    expect(getDayStatus(2, 1).status).toBe('overbooked');

    expect(getDayStatus(0, 2).status).toBe('available');
    expect(getDayStatus(1, 2).status).toBe('free');
    expect(getDayStatus(2, 2).status).toBe('full');
    expect(getDayStatus(3, 2).status).toBe('overbooked');

    expect(getDayStatus(1, 2, { title: 'Family function' })).toEqual({
      status: 'blocked',
      count: 1,
      limit: 2,
      blockTitle: 'Family function',
    });
  });
});

describe('isDateInBlock', () => {
  const block = { start_date: '2026-02-12', end_date: '2026-02-14' };

  it('includes start and end dates and excludes outside dates', () => {
    expect(isDateInBlock('2026-02-11', block)).toBe(false);
    expect(isDateInBlock('2026-02-12', block)).toBe(true);
    expect(isDateInBlock('2026-02-13', block)).toBe(true);
    expect(isDateInBlock('2026-02-14', block)).toBe(true);
    expect(isDateInBlock('2026-02-15', block)).toBe(false);
  });
});

describe('buildWeekShareText', () => {
  it('formats non-cancelled events for the week without money', () => {
    const week = buildWeekDays('2026-12-31', 0);
    const map = new Map<string, CalendarEventItem[]>([
      [
        '2026-12-31',
        [
          {
            id: '1',
            bill_no: 101,
            event_date: '2026-12-31',
            event_time: '19:30:00',
            title: 'Patel Wedding',
            event_type: 'wedding',
            venue: 'Sardar Hall',
            status: 'confirmed',
            est_guests: 300,
            final_guests: 350,
            client_name: 'Ramesh Patel',
          },
          {
            id: '2',
            bill_no: 102,
            event_date: '2026-12-31',
            event_time: null,
            title: 'Cancelled Party',
            event_type: null,
            venue: null,
            status: 'cancelled',
            est_guests: 100,
            final_guests: null,
            client_name: null,
          },
        ],
      ],
    ]);

    const text = buildWeekShareText(week, map, {
      header: 'Schedule',
      empty: 'No events',
      untitled: 'Order',
      guests: (n) => `${n} guests`,
    });

    expect(text).toContain('31/12/2026');
    expect(text).toContain('19:30 | Patel Wedding | Sardar Hall | 350 guests');
    expect(text).not.toContain('Cancelled Party');
    expect(text).not.toContain('₹');
  });
});
