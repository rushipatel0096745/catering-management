import { describe, expect, it } from 'vitest';
import { buildCashbookLedger, modeToAccount } from './cashbookUtils';

describe('cashbook running balance & account mapping', () => {
  it('computes running balance from opening 10,000 + in 5,000 - out 1,200 = 15,000 then 13,800', () => {
    const result = buildCashbookLedger(
      [
        { entry_date: '2026-11-02', direction: 'out', amount_paise: 120_000 },
        { entry_date: '2026-11-01', direction: 'in', amount_paise: 500_000 },
      ],
      1_000_000,
    );

    expect(result.rows.map((r) => r.runningBalancePaise)).toEqual([1_500_000, 1_380_000]);
    expect(result.rows.map((r) => r.isLastOfDay)).toEqual([true, true]);
    expect(result.totalInPaise).toBe(500_000);
    expect(result.totalOutPaise).toBe(120_000);
    expect(result.closingPaise).toBe(1_380_000);
  });

  it('maps cheque and online to bank, and cash to cash', () => {
    expect(modeToAccount('cash')).toBe('cash');
    expect(modeToAccount('online')).toBe('bank');
    expect(modeToAccount('cheque')).toBe('bank');
  });

  it('omits days with no entries and marks daily closing on the last row of each day', () => {
    const result = buildCashbookLedger(
      [
        { entry_date: '2026-11-01', direction: 'in', amount_paise: 100_000 },
        { entry_date: '2026-11-01', direction: 'out', amount_paise: 25_000 },
        { entry_date: '2026-11-05', direction: 'in', amount_paise: 50_000 },
      ],
      0,
    );
    expect(result.rows).toHaveLength(3);
    expect(result.rows.map((r) => r.isLastOfDay)).toEqual([false, true, true]);
    expect(result.rows[1].runningBalancePaise).toBe(75_000);
    expect(result.rows[2].runningBalancePaise).toBe(125_000);
  });
});
