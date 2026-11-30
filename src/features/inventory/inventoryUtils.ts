/** Convert a quantity in a purchase unit into the item's base unit. */
export function toBaseQuantity(qty: number, factor: number): number {
  if (!Number.isFinite(qty) || !Number.isFinite(factor) || qty <= 0 || factor <= 0) {
    return 0;
  }
  return Number((qty * factor).toFixed(4));
}

/** Price per base unit in integer paise (rounded to nearest paise, matching save_purchase). */
export function pricePerBaseUnitPaise(lineTotalPaise: number, baseQty: number): number {
  if (!Number.isFinite(lineTotalPaise) || !Number.isFinite(baseQty) || baseQty <= 0) {
    return 0;
  }
  return Math.round(lineTotalPaise / baseQty);
}

/** Suggested reorder quantity in base units. */
export function suggestReorderQty(minStock: number, balance: number): number {
  const diff = minStock - balance;
  return diff > 0 ? Number(diff.toFixed(4)) : 0;
}

/** Sum of integer paise line totals. */
export function sumPurchaseTotalPaise(
  lines: readonly { line_total_paise: number }[],
): number {
  return lines.reduce((sum, l) => sum + l.line_total_paise, 0);
}
