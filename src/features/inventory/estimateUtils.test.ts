import { describe, expect, it } from 'vitest';
import {
  calcToBuyQty,
  calcVariancePct,
  getVarianceBand,
  validateReturnChecklistRow,
} from './estimateUtils';

describe('ingredient variance, to-buy, and equipment return checklist helpers', () => {
  it('calculates variance percent and colour bands', () => {
    expect(calcVariancePct(0, 5)).toBeNull();
    expect(getVarianceBand(null)).toBe('neutral');

    const pct12 = calcVariancePct(16, 2); // 12.5%
    expect(pct12).toBeCloseTo(12.5);
    expect(getVarianceBand(pct12)).toBe('amber');

    const pct30 = calcVariancePct(10, 3); // 30%
    expect(getVarianceBand(pct30)).toBe('red');

    const pctUnder = calcVariancePct(10, -2); // -20%
    expect(getVarianceBand(pctUnder)).toBe('neutral');
  });

  it('computes to-buy quantity clamped at 0', () => {
    expect(calcToBuyQty(16, 0, 10)).toBe(6);
    expect(calcToBuyQty(16, 6, 10)).toBe(0);
    expect(calcToBuyQty(10, 5, 20)).toBe(0);
  });

  it('validates return checklist so returned + lost + damaged <= outstanding', () => {
    expect(validateReturnChecklistRow(12, 10, 1, 1)).toBe(true);
    expect(validateReturnChecklistRow(12, 11, 1, 1)).toBe(false);
    expect(validateReturnChecklistRow(12, -1, 0, 0)).toBe(false);
  });
});
