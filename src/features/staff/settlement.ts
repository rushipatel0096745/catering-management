import type { LedgerType } from '@/types/database';

export interface PayoutRowInput {
  entry_type: LedgerType;
  amount_paise: number;
}

/**
 * Payout amount = open earnings + open adjustments - open advances - open deductions.
 * Amounts are integer paise; adjustments are signed.
 */
export function calculatePayoutPaise(rows: readonly PayoutRowInput[]): number {
  let total = 0;
  for (const row of rows) {
    switch (row.entry_type) {
      case 'earning':
      case 'adjustment':
        total += row.amount_paise;
        break;
      case 'advance':
      case 'deduction':
        total -= row.amount_paise;
        break;
    }
  }
  return total;
}

export type SettlementCheck =
  | { ok: true; payoutPaise: number }
  | { ok: false; payoutPaise: number; reason: 'empty' | 'negative' };

export function validateSettlement(rows: readonly PayoutRowInput[]): SettlementCheck {
  if (rows.length === 0) {
    return { ok: false, payoutPaise: 0, reason: 'empty' };
  }
  const payoutPaise = calculatePayoutPaise(rows);
  if (payoutPaise < 0) {
    return { ok: false, payoutPaise, reason: 'negative' };
  }
  return { ok: true, payoutPaise };
}

export function computePartialAdvanceRecovery(
  advanceAmountPaise: number,
  recoverAmountPaise: number,
): { settledPaise: number; remainderPaise: number } {
  if (!Number.isInteger(advanceAmountPaise) || advanceAmountPaise <= 0) {
    throw new Error('Advance amount must be positive integer paise');
  }
  if (
    !Number.isInteger(recoverAmountPaise) ||
    recoverAmountPaise <= 0 ||
    recoverAmountPaise >= advanceAmountPaise
  ) {
    throw new Error('Recovered amount must be between 1 paise and less than the advance');
  }
  return {
    settledPaise: recoverAmountPaise,
    remainderPaise: advanceAmountPaise - recoverAmountPaise,
  };
}
