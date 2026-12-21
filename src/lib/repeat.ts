import type { Invoice } from './types';
import { addMonthsISO } from './invoice';
import { uid } from './id';

// A monthly invoice is repeated by hand: this builds next month's draft and marks the original as done,
// so the same invoice is never repeated twice.
export function createNextInvoice(invoice: Invoice, number: string, now = Date.now()): { next: Invoice; source: Invoice } {
  const shift = (iso: string) => (iso ? addMonthsISO(iso, 1) : '');
  const next: Invoice = {
    ...structuredClone(invoice),
    id: uid(),
    number,
    status: 'draft',
    date: shift(invoice.date),
    customDueDate: shift(invoice.customDueDate),
    amountPaid: 0,
    repeat: 'monthly',
    nextCreated: false,
    createdAt: now,
    updatedAt: now,
    items: invoice.items.map((it) => ({ ...it, id: uid(), dateFrom: shift(it.dateFrom), dateTo: shift(it.dateTo) })),
  };
  return { next, source: { ...invoice, nextCreated: true } };
}
