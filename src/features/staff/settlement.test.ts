import { describe, expect, it } from 'vitest';
import {
  calculatePayoutPaise,
  computePartialAdvanceRecovery,
  validateSettlement,
} from './settlement';

describe('staff settlement payout calculation', () => {
  it('computes payout for earnings minus advance and deduction (3000 + 2000 - 1000 - 200 = 3800)', () => {
    const payout = calculatePayoutPaise([
      { entry_type: 'earning', amount_paise: 300_000 },
      { entry_type: 'earning', amount_paise: 200_000 },
      { entry_type: 'advance', amount_paise: 100_000 },
      { entry_type: 'deduction', amount_paise: 20_000 },
    ]);
    expect(payout).toBe(380_000);
  });

  it('applies signed adjustments (-300 reduces payout, +300 increases payout)', () => {
    const base = [
      { entry_type: 'earning' as const, amount_paise: 100_000 },
    ];
    expect(
      calculatePayoutPaise([...base, { entry_type: 'adjustment', amount_paise: -30_000 }]),
    ).toBe(70_000);
    expect(
      calculatePayoutPaise([...base, { entry_type: 'adjustment', amount_paise: 30_000 }]),
    ).toBe(130_000);
  });

  it('blocks settlement when advances exceed earnings (1000 - 1500 = -500)', () => {
    const result = validateSettlement([
      { entry_type: 'earning', amount_paise: 100_000 },
      { entry_type: 'advance', amount_paise: 150_000 },
    ]);
    expect(result).toEqual({
      ok: false,
      payoutPaise: -50_000,
      reason: 'negative',
    });
  });

  it('splits partial advance recovery into settled portion and open remainder (1500 -> 1000 + 500)', () => {
    expect(computePartialAdvanceRecovery(150_000, 100_000)).toEqual({
      settledPaise: 100_000,
      remainderPaise: 50_000,
    });
  });
});
