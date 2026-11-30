import { describe, expect, it } from 'vitest';
import { buildReceiptPath, calcReceiptDimensions } from './receiptUtils';

describe('calcReceiptDimensions', () => {
  it('keeps dimensions unchanged when already within maxSide', () => {
    expect(calcReceiptDimensions(1200, 900, 1600)).toEqual({ width: 1200, height: 900 });
    expect(calcReceiptDimensions(1600, 1600, 1600)).toEqual({ width: 1600, height: 1600 });
  });

  it('scales landscape images so width is maxSide', () => {
    expect(calcReceiptDimensions(3200, 2400, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(calcReceiptDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it('scales portrait images so height is maxSide', () => {
    expect(calcReceiptDimensions(1800, 3600, 1600)).toEqual({ width: 800, height: 1600 });
  });

  it('handles non-integer aspect ratios cleanly', () => {
    const res = calcReceiptDimensions(4032, 3024, 1600);
    expect(res.width).toBe(1600);
    expect(res.height).toBe(1200);
  });

  it('guards against zero or negative dimensions', () => {
    expect(calcReceiptDimensions(0, 500, 1600)).toEqual({ width: 1, height: 1 });
    expect(calcReceiptDimensions(-10, -20, 1600)).toEqual({ width: 1, height: 1 });
  });
});

describe('buildReceiptPath', () => {
  it('uses event_id and year from paidOn', () => {
    expect(buildReceiptPath('evt-123', '2026-04-15', 'uuid-1')).toBe(
      'evt-123/2026/uuid-1.jpg',
    );
  });

  it('uses overhead when eventId is null', () => {
    expect(buildReceiptPath(null, '2025-11-02', 'uuid-2')).toBe(
      'overhead/2025/uuid-2.jpg',
    );
  });
});
