const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Parse a rupee string (e.g. "50", "1,250.5", "50.25") into integer paise
 * without using floating-point multiplication.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;

  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) {
    return null;
  }

  const [rupeePart, paisePart = ''] = cleaned.split('.');
  const rupees = Number.parseInt(rupeePart, 10);
  const paise = Number.parseInt(paisePart.padEnd(2, '0'), 10);

  if (!Number.isFinite(rupees) || !Number.isFinite(paise)) {
    return null;
  }

  return rupees * 100 + paise;
}

/**
 * Format integer paise to a plain or Indian-grouped rupee string for inputs.
 */
export function formatPaiseToRupeeString(
  paise: number | null | undefined,
  grouped = false,
): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) {
    return '';
  }

  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;

  const rupeeStr = grouped ? inrFormatter.format(rupees) : String(rupees);
  if (rem === 0) {
    return `${sign}${rupeeStr}`;
  }

  const paiseStr = String(rem).padStart(2, '0').replace(/0$/, '');
  return `${sign}${rupeeStr}.${paiseStr}`;
}

/**
 * Format integer paise as INR currency with Indian digit grouping (e.g. "Rs 1,250" or "Rs 50.50").
 */
export function formatINR(paise: number | null | undefined, emptyFallback = '—'): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) {
    return emptyFallback;
  }
  return `₹${formatPaiseToRupeeString(paise, true)}`;
}
