import { addMonthsISO } from './invoice.js';
import { uid } from './id.js';

// A monthly invoice is repeated by hand: this builds next month's draft and marks the original as done,
// so the same invoice is never repeated twice.
export function createNextInvoice(invoice, number, now = Date.now()) {
  const shift = (iso) => (iso ? addMonthsISO(iso, 1) : '');
  const next = {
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
