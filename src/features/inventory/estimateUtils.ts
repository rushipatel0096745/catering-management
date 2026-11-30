export type VarianceBand = 'neutral' | 'amber' | 'red';

export function calcVariancePct(planned: number, variance: number): number | null {
  if (!Number.isFinite(planned) || planned <= 0) return null;
  return (variance / planned) * 100;
}

export function getVarianceBand(variancePct: number | null): VarianceBand {
  if (variancePct === null) return 'neutral';
  if (variancePct > 25) return 'red';
  if (variancePct > 10) return 'amber';
  return 'neutral';
}

export function calcToBuyQty(planned: number, issued: number, stock: number): number {
  const diff = planned - issued - stock;
  return diff > 0 ? Number(diff.toFixed(4)) : 0;
}

export function validateReturnChecklistRow(
  outstanding: number,
  returned: number,
  lost: number,
  damaged: number,
): boolean {
  if (
    !Number.isInteger(returned) ||
    !Number.isInteger(lost) ||
    !Number.isInteger(damaged) ||
    returned < 0 ||
    lost < 0 ||
    damaged < 0
  ) {
    return false;
  }
  return returned + lost + damaged <= outstanding;
}
