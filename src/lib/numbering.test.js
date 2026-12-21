import { describe, expect, it } from 'vitest';
import { DEFAULT_NUMBERING, formatNumber, nextNumber, normalizeNumbering } from './numbering.js';

const inv = (...numbers) => numbers.map((number) => ({ number }));

describe('invoice numbers', () => {
  it('starts at 1, and again at 1 once every invoice is deleted', () => {
    expect(nextNumber([], DEFAULT_NUMBERING, '2026-12-21')).toBe('INV-0001');
  });

  it('continues after the highest number, even with gaps', () => {
    expect(nextNumber(inv('INV-0001', 'INV-0003'), DEFAULT_NUMBERING, '2026-12-21')).toBe('INV-0004');
  });

  it('honours the prefix and the number of digits', () => {
    const numbering = { prefix: 'FA-', digits: 3, includeYear: false };
    expect(nextNumber(inv('FA-009'), numbering, '2026-01-01')).toBe('FA-010');
    expect(formatNumber(7, numbering, '2026')).toBe('FA-007');
  });

  it('ignores invoices that use a different prefix', () => {
    expect(nextNumber(inv('INV-0009'), { prefix: 'FA-', digits: 4, includeYear: false }, '2026-01-01')).toBe('FA-0001');
  });

  it('can include the year and restart the count every year', () => {
    const numbering = { prefix: 'INV-', digits: 4, includeYear: true };
    const existing = inv('INV-2025-0041', 'INV-2026-0002');
    expect(nextNumber(existing, numbering, '2026-12-21')).toBe('INV-2026-0003');
    expect(nextNumber(existing, numbering, '2027-01-02')).toBe('INV-2027-0001');
  });

  it('does not mistake a year-style number for a plain one', () => {
    expect(nextNumber(inv('INV-2026-0005'), DEFAULT_NUMBERING, '2026-12-21')).toBe('INV-0001');
  });

  it('repairs invalid settings', () => {
    expect(normalizeNumbering({ prefix: 5, digits: 'x' })).toEqual(DEFAULT_NUMBERING);
    expect(normalizeNumbering({ digits: 99 }).digits).toBe(8);
    expect(normalizeNumbering({ digits: 0 }).digits).toBe(4);
  });
});
