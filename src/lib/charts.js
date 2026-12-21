import { effectiveStatus, totals } from './invoice.js';

const paidOf = (inv) => {
  const total = totals(inv).total;
  return inv.status === 'paid' ? total : Math.min(Math.max(Number(inv.amountPaid) || 0, 0), total);
};

// Currencies used by the invoices, most used first. Amounts in different currencies are never added together.
export function currenciesByUse(invoices) {
  const n = {};
  for (const inv of invoices) n[inv.currency] = (n[inv.currency] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
}

const monthKey = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;

// Issued (not draft) invoices of the last `months` months, split into paid and unpaid amounts.
export function monthlySeries(invoices, currency, now = new Date(), months = 6) {
  const series = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    series.push({ key: monthKey(d.getFullYear(), d.getMonth()), year: d.getFullYear(), month: d.getMonth(), paid: 0, unpaid: 0 });
  }
  for (const inv of invoices) {
    if (inv.currency !== currency || inv.status === 'draft') continue;
    const slot = series.find((s) => s.key === (inv.date || '').slice(0, 7));
    if (!slot) continue;
    const total = totals(inv).total;
    const paid = paidOf(inv);
    slot.paid += paid;
    slot.unpaid += total - paid;
  }
  return series;
}

// Invoice totals by status, drafts included.
export function statusTotals(invoices, currency) {
  const out = { paid: 0, sent: 0, overdue: 0, draft: 0 };
  for (const inv of invoices) {
    if (inv.currency !== currency) continue;
    out[effectiveStatus(inv)] += totals(inv).total;
  }
  return out;
}

// Clients with the most invoiced (not draft) money.
export function topClients(invoices, currency, limit = 5) {
  const by = {};
  for (const inv of invoices) {
    if (inv.currency !== currency || inv.status === 'draft') continue;
    const name = inv.client?.name || '—';
    by[name] = (by[name] || 0) + totals(inv).total;
  }
  return Object.entries(by)
    .map(([name, total]) => ({ name, total }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}
