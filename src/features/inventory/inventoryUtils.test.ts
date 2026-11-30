import { describe, expect, it } from 'vitest';
import {
  pricePerBaseUnitPaise,
  suggestReorderQty,
  sumPurchaseTotalPaise,
  toBaseQuantity,
} from './inventoryUtils';

describe('inventory unit conversion, pricing, and reorder helpers', () => {
  it('converts 2 mann of onion at 20 kg/mann to 40 kg', () => {
    expect(toBaseQuantity(2, 20)).toBe(40);
  });

  it('calculates price per base unit (Rs 1,600 for 40 kg -> Rs 40/kg = 4000 paise)', () => {
    expect(pricePerBaseUnitPaise(160_000, 40)).toBe(4_000);
  });

  it('suggests reorder quantity as min_stock - balance (35 - 30 = 5, 0 when sufficient)', () => {
    expect(suggestReorderQty(35, 30)).toBe(5);
    expect(suggestReorderQty(35, 40)).toBe(0);
  });

  it('sums purchase line totals in paise', () => {
    expect(
      sumPurchaseTotalPaise([
        { line_total_paise: 160_000 },
        { line_total_paise: 240_000 },
      ]),
    ).toBe(400_000);
  });
});
