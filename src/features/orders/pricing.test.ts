import { describe, expect, it } from 'vitest';
import { calcBillTotals, calcLineTotal } from './pricing';

describe('calcLineTotal', () => {
  it('uchak_per_dish: 100 plates at Rs 50 -> Rs 5,000 (500,000 paise)', () => {
    expect(calcLineTotal('uchak_per_dish', 100, 5000, null, null)).toBe(500_000);
  });

  it('three uchak_per_dish lines of 100 plates at Rs 50 -> Rs 15,000 (1,500,000 paise)', () => {
    const lines = [
      calcLineTotal('uchak_per_dish', 100, 5000, null, null),
      calcLineTotal('uchak_per_dish', 100, 5000, null, null),
      calcLineTotal('uchak_per_dish', 100, 5000, null, null),
    ];
    const totals = calcBillTotals(lines, [], 0);
    expect(totals.menuTotalPaise).toBe(1_500_000);
    expect(totals.billTotalPaise).toBe(1_500_000);
  });

  it('uchak_per_batch: 100 plates, batch 50, Rs 2,000 -> Rs 4,000 (400,000 paise)', () => {
    expect(calcLineTotal('uchak_per_batch', 100, 200_000, 50, null)).toBe(400_000);
  });

  it('uchak_per_batch: 120 plates, batch 50, Rs 2,000 -> Rs 6,000 (3 batches, 600,000 paise)', () => {
    expect(calcLineTotal('uchak_per_batch', 120, 200_000, 50, null)).toBe(600_000);
  });

  it('direct: 10 x Rs 120 -> Rs 1,200 (120,000 paise)', () => {
    expect(calcLineTotal('direct', 10, 12_000, null, null)).toBe(120_000);
  });

  it('lump_sum: Rs 7,500 -> Rs 7,500 (750,000 paise)', () => {
    expect(calcLineTotal('lump_sum', 0, null, null, 750_000)).toBe(750_000);
  });

  it('uchak_per_event: returns lump sum or 0 if empty', () => {
    expect(calcLineTotal('uchak_per_event', 250, 1000, null, 1_000_000)).toBe(1_000_000);
    expect(calcLineTotal('uchak_per_event', 250, 1000, null, null)).toBe(0);
  });

  it('per_plate: 200 plates at Rs 350 -> Rs 70,000 regardless of included dishes', () => {
    const line = {
      pricing_mode: 'per_plate' as const,
      quantity: 200,
      rate_paise: 35_000,
      includes: ['Dal', 'Kadhi', 'Rotli', 'Shaak', 'Rice'],
    };
    const totalWithFive = calcLineTotal(line.pricing_mode, line.quantity, line.rate_paise, null, null);
    expect(totalWithFive).toBe(7_000_000);

    // Adding or removing included dishes does not change the line total or bill total
    const afterAdd = { ...line, includes: [...line.includes, 'Gulab Jamun'] };
    const afterRemove = { ...line, includes: line.includes.slice(0, 2) };
    const totalAfterAdd = calcLineTotal(afterAdd.pricing_mode, afterAdd.quantity, afterAdd.rate_paise, null, null);
    const totalAfterRemove = calcLineTotal(afterRemove.pricing_mode, afterRemove.quantity, afterRemove.rate_paise, null, null);

    expect(totalAfterAdd).toBe(7_000_000);
    expect(totalAfterRemove).toBe(7_000_000);
    expect(calcBillTotals([totalWithFive], [], 0).billTotalPaise).toBe(7_000_000);
    expect(calcBillTotals([totalAfterAdd], [], 0).billTotalPaise).toBe(7_000_000);
    expect(calcBillTotals([totalAfterRemove], [], 0).billTotalPaise).toBe(7_000_000);
  });
});

describe('calcBillTotals', () => {
  it('adds extras, subtracts discount, and never goes below zero', () => {
    const totals = calcBillTotals([500_000], [50_000], 20_000);
    expect(totals.billTotalPaise).toBe(530_000);

    const floored = calcBillTotals([10_000], [], 50_000);
    expect(floored.billTotalPaise).toBe(0);
  });
});
