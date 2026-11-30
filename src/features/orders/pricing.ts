import type { PricingMode } from '@/types/database';

/**
 * Matches public.calc_line_total in supabase/migrations/0001_schema.sql.
 * Returns integer paise.
 */
export function calcLineTotal(
  mode: PricingMode,
  quantity: number | null | undefined,
  ratePaise: number | null | undefined,
  batchSize: number | null | undefined,
  lumpSumPaise: number | null | undefined,
): number {
  const qty = quantity ?? 0;
  const rate = ratePaise ?? 0;
  const lump = lumpSumPaise ?? 0;

  switch (mode) {
    case 'uchak_per_batch': {
      if (!batchSize || batchSize <= 0) return 0;
      return Math.round(Math.ceil(qty / batchSize) * rate);
    }
    case 'uchak_per_event':
    case 'lump_sum':
      return Math.round(lump);
    default:
      return Math.round(qty * rate);
  }
}

export function calcBillTotals(
  lineTotalsPaise: number[],
  extrasPaise: number[],
  discountPaise: number | null | undefined,
) {
  const menuTotalPaise = lineTotalsPaise.reduce((sum, n) => sum + n, 0);
  const extrasTotalPaise = extrasPaise.reduce((sum, n) => sum + n, 0);
  const discount = Math.max(0, discountPaise ?? 0);
  const billTotalPaise = Math.max(0, menuTotalPaise + extrasTotalPaise - discount);

  return {
    menuTotalPaise,
    extrasTotalPaise,
    discountPaise: discount,
    billTotalPaise,
  };
}
