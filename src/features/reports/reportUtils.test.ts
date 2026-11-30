import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  getAgeBucket,
  getPresetDateRange,
  parseIsoDate,
} from './reportUtils';

describe('report date range presets', () => {
  it('places Jan 15, 2027 in FY 2026-27 (2026-04-01 to 2027-03-31)', () => {
    expect(getPresetDateRange('this_fy', parseIsoDate('2027-01-15'))).toEqual({
      from: '2026-04-01',
      to: '2027-03-31',
    });
  });

  it('places May 15, 2026 in the same FY 2026-27 (2026-04-01 to 2027-03-31)', () => {
    expect(getPresetDateRange('this_fy', parseIsoDate('2026-05-15'))).toEqual({
      from: '2026-04-01',
      to: '2027-03-31',
    });
  });

  it('computes last_fy relative to May 15, 2026 as 2025-04-01 to 2026-03-31', () => {
    expect(getPresetDateRange('last_fy', parseIsoDate('2026-05-15'))).toEqual({
      from: '2025-04-01',
      to: '2026-03-31',
    });
  });

  it('computes last_30_days ending today inclusive', () => {
    const ref = parseIsoDate('2026-11-30');
    const range = getPresetDateRange('last_30_days', ref);
    expect(range).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(daysBetween(range.from, range.to) + 1).toBe(30);
  });
});

describe('receivables age buckets', () => {
  it('buckets 10 -> 0_30, 45 -> 31_60, 120 -> over_90', () => {
    expect(getAgeBucket(10)).toBe('0_30');
    expect(getAgeBucket(30)).toBe('0_30');
    expect(getAgeBucket(31)).toBe('31_60');
    expect(getAgeBucket(45)).toBe('31_60');
    expect(getAgeBucket(75)).toBe('61_90');
    expect(getAgeBucket(120)).toBe('over_90');
  });
});
