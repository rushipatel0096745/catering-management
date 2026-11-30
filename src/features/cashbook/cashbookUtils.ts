import type { CashBookRow, PayMode } from '@/types/database';

export type CashAccount = 'cash' | 'bank';

export function modeToAccount(mode: PayMode): CashAccount {
  return mode === 'cash' ? 'cash' : 'bank';
}

export interface CashbookRunningRow<T extends Pick<CashBookRow, 'entry_date' | 'direction' | 'amount_paise'>> {
  row: T;
  runningBalancePaise: number;
  isLastOfDay: boolean;
}

export interface CashbookSummary<T extends Pick<CashBookRow, 'entry_date' | 'direction' | 'amount_paise'>> {
  rows: CashbookRunningRow<T>[];
  openingPaise: number;
  totalInPaise: number;
  totalOutPaise: number;
  closingPaise: number;
}

/**
 * Sorts entries oldest-first and computes running balance + daily closing markers.
 * Days with no entries do not appear.
 */
export function buildCashbookLedger<
  T extends Pick<CashBookRow, 'entry_date' | 'direction' | 'amount_paise'>,
>(entries: readonly T[], openingPaise: number): CashbookSummary<T> {
  const sorted = [...entries].sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  let balance = openingPaise;
  let totalInPaise = 0;
  let totalOutPaise = 0;

  const rows: CashbookRunningRow<T>[] = sorted.map((row, idx) => {
    if (row.direction === 'in') {
      balance += row.amount_paise;
      totalInPaise += row.amount_paise;
    } else {
      balance -= row.amount_paise;
      totalOutPaise += row.amount_paise;
    }
    const next = sorted[idx + 1];
    const isLastOfDay = !next || next.entry_date !== row.entry_date;
    return {
      row,
      runningBalancePaise: balance,
      isLastOfDay,
    };
  });

  return {
    rows,
    openingPaise,
    totalInPaise,
    totalOutPaise,
    closingPaise: balance,
  };
}
