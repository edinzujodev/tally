import { describe, expect, it } from 'vitest';
import { createNextInvoice } from './repeat.js';

const invoice = {
  id: 'a', number: 'INV-0001', status: 'paid', date: '2026-01-31', terms: 'custom', customDueDate: '2026-02-15',
  amountPaid: 100, repeat: 'monthly', nextCreated: false, currency: 'EUR',
  items: [{ id: 'l1', description: 'Hosting', quantity: 1, unit: 'project', rate: 100, dateFrom: '2026-01-01', dateTo: '2026-01-31' }],
};

describe('repeating a monthly invoice', () => {
  const { next, source } = createNextInvoice(invoice, 'INV-0002', 123);

  it('makes next month\'s draft with a new number and id', () => {
    expect(next).toMatchObject({ number: 'INV-0002', status: 'draft', amountPaid: 0, repeat: 'monthly', nextCreated: false });
    expect(next.id).not.toBe(invoice.id);
  });

  it('moves the invoice date, due date and line periods by one month', () => {
    expect(next.date).toBe('2026-02-28');
    expect(next.customDueDate).toBe('2026-03-15');
    expect(next.items[0]).toMatchObject({ dateFrom: '2026-02-01', dateTo: '2026-02-28', description: 'Hosting', rate: 100 });
    expect(next.items[0].id).not.toBe('l1');
  });

  it('marks the original as repeated so it cannot be repeated twice', () => {
    expect(source.nextCreated).toBe(true);
  });

  it('leaves the original untouched', () => {
    expect(invoice.nextCreated).toBe(false);
    expect(invoice.items[0].dateTo).toBe('2026-01-31');
  });
});
