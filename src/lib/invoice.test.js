import { describe, expect, it } from 'vitest';
import {
  addMonthsISO, dueDateFor, effectiveStatus, formatDate, lineAmount, money, periodText, termOptionLabel, totals, unitLabel,
} from './invoice.js';

const item = (quantity, rate) => ({ quantity, rate });

describe('line amounts and totals', () => {
  it('multiplies quantity by rate and rounds to cents', () => {
    expect(lineAmount(item(3, 19.99))).toBe(59.97);
    expect(lineAmount(item(0.333, 10))).toBe(3.33);
    expect(lineAmount(item('', 10))).toBe(0);
  });

  it('adds taxes on the subtotal and subtracts what was paid', () => {
    const T = totals({
      items: [item(24, 55), item(1, 120)],
      taxes: [{ id: 'a', name: 'PDV', rate: 17 }],
      amountPaid: 500,
    });
    expect(T.subtotal).toBe(1440);
    expect(T.taxes[0].amount).toBe(244.8);
    expect(T.total).toBe(1684.8);
    expect(T.balance).toBe(1184.8);
  });

  it('works without taxes or payments', () => {
    expect(totals({ items: [item(2, 50)], taxes: undefined, amountPaid: undefined })).toMatchObject({ total: 100, balance: 100 });
  });
});

describe('dates', () => {
  it('computes the due date from the terms', () => {
    expect(dueDateFor({ date: '2026-12-14', terms: '30' })).toBe('2027-01-13');
    expect(dueDateFor({ date: '2026-12-14', terms: 'receipt' })).toBe('2026-12-14');
    expect(dueDateFor({ date: '2026-12-14', terms: 'custom', customDueDate: '2027-02-01' })).toBe('2027-02-01');
  });

  it('always formats dates as dd/mm/yyyy', () => {
    expect(formatDate('2026-12-23')).toBe('23/12/2026');
    expect(formatDate('')).toBe('');
  });

  it('shows a period as a range, a single day, or nothing', () => {
    expect(periodText({ dateFrom: '2026-12-01', dateTo: '2026-12-12' })).toBe('01/12/2026 – 12/12/2026');
    expect(periodText({ dateFrom: '2026-12-01', dateTo: '2026-12-01' })).toBe('01/12/2026');
    expect(periodText({ dateFrom: '', dateTo: '' })).toBe('');
  });

  it('moves a date by whole months and clamps to the end of a shorter month', () => {
    expect(addMonthsISO('2026-01-15', 1)).toBe('2026-02-15');
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsISO('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsISO('2026-12-20', 1)).toBe('2027-01-20');
    expect(addMonthsISO('2026-01-20', -1)).toBe('2025-12-20');
  });
});

describe('status', () => {
  it('turns a sent invoice past its due date into overdue', () => {
    expect(effectiveStatus({ status: 'sent', date: '2000-01-01', terms: '15' })).toBe('overdue');
    expect(effectiveStatus({ status: 'sent', date: '2999-01-01', terms: '15' })).toBe('sent');
    expect(effectiveStatus({ status: 'paid', date: '2000-01-01', terms: '15' })).toBe('paid');
    expect(effectiveStatus({ status: 'draft', date: '2000-01-01', terms: '15' })).toBe('draft');
  });
});

describe('labels and money', () => {
  it('translates units and payment terms', () => {
    expect(unitLabel({ unit: 'hrs' }, 'en-US')).toBe('Hour');
    expect(unitLabel({ unit: 'hrs' }, 'bs-BA')).toBe('Sat');
    expect(unitLabel({ unit: 'project' }, 'bs-BA')).toBe('Usluga');
    expect(termOptionLabel('receipt', 'bs-BA')).toBe('Po prijemu');
    expect(termOptionLabel('15', 'en-US')).toBe('Net 15 days');
  });

  it('formats money in the chosen currency', () => {
    expect(money(1440, 'EUR', 'en-US')).toBe('€1,440.00');
    expect(money('x', 'USD', 'en-US')).toBe('$0.00');
  });
});
