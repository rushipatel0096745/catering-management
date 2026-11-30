import { describe, expect, it } from 'vitest';
import { expenseFormSchema } from './expenseSchema';

const baseValid = {
  amount_paise: 50000,
  category_id: 'cat-1',
  event_id: null,
  mode: 'cash' as const,
  vendor_id: null,
  paid_on: '2026-04-15',
  description: 'Vegetables',
};

describe('expenseFormSchema', () => {
  it('accepts a valid cash overhead expense without vendor', () => {
    const res = expenseFormSchema.safeParse(baseValid);
    expect(res.success).toBe(true);
  });

  it('rejects zero or negative amount', () => {
    expect(expenseFormSchema.safeParse({ ...baseValid, amount_paise: 0 }).success).toBe(false);
    expect(expenseFormSchema.safeParse({ ...baseValid, amount_paise: -100 }).success).toBe(false);
  });

  it('rejects credit mode without a vendor', () => {
    const res = expenseFormSchema.safeParse({
      ...baseValid,
      mode: 'credit',
      vendor_id: null,
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const vendorError = res.error.issues.find((i) => i.path.includes('vendor_id'));
      expect(vendorError?.message).toBe('Vendor is required for credit expenses');
    }
  });

  it('accepts credit mode when a vendor is selected', () => {
    const res = expenseFormSchema.safeParse({
      ...baseValid,
      mode: 'credit',
      vendor_id: 'vendor-1',
    });
    expect(res.success).toBe(true);
  });
});
