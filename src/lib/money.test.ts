import { describe, expect, it } from 'vitest';
import { formatINR, formatPaiseToRupeeString, parseRupeesToPaise } from './money';

describe('Indian digit grouping & paise conversion', () => {
  it('formats 125000 rupees (12,500,000 paise) as ₹1,25,000', () => {
    expect(formatINR(12_500_000)).toBe('₹1,25,000');
    expect(formatPaiseToRupeeString(12_500_000, true)).toBe('1,25,000');
  });

  it('formats lakhs and crores with Indian grouping', () => {
    expect(formatINR(100_000_000)).toBe('₹10,00,000');
    expect(formatINR(500_050)).toBe('₹5,000.5');
  });

  it('parses rupee strings to exact integer paise', () => {
    expect(parseRupeesToPaise('50')).toBe(5000);
    expect(parseRupeesToPaise('1,25,000.50')).toBe(12_500_050);
    expect(parseRupeesToPaise('19.99')).toBe(1999);
  });
});
