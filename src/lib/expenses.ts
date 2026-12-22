import type { Expense, Invoice } from './types';
import { paidOf } from './charts';

// Stored as these English names; shown translated.
export const EXPENSE_CATEGORIES = ['Software', 'Office', 'Equipment', 'Travel', 'Marketing', 'Services', 'Taxes & fees', 'Other'];

export interface DateRange { from: string; to: string } // ISO dates, both ends included

export const inRange = (iso: string, r: DateRange) => Boolean(iso) && (!r.from || iso >= r.from) && (!r.to || iso <= r.to);

const amountOf = (e: Expense) => Math.max(Number(e.amount) || 0, 0);

// Every currency that has an invoice or an expense, most used first. Currencies are never added together.
export function currenciesInUse(invoices: Pick<Invoice, 'currency'>[], expenses: Pick<Expense, 'currency'>[]) {
  const n: Record<string, number> = {};
  for (const x of [...invoices, ...expenses]) n[x.currency] = (n[x.currency] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
}

export interface MonthResult { key: string; year: number; month: number; income: number; expenses: number }

// Income is the money received on issued (not draft) invoices dated in the range; expenses are those dated in the range.
export function profitAndLoss(invoices: Invoice[], expenses: Expense[], currency: string, range: DateRange) {
  const months: MonthResult[] = [];
  const start = new Date((range.from || range.to) + 'T00:00:00');
  const end = new Date((range.to || range.from) + 'T00:00:00');
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor <= end && months.length < 36) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    months.push({ key, year: cursor.getFullYear(), month: cursor.getMonth(), income: 0, expenses: 0 });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  let income = 0;
  let spent = 0;
  for (const inv of invoices) {
    if (inv.currency !== currency || inv.status === 'draft' || !inRange(inv.date, range)) continue;
    const v = paidOf(inv);
    income += v;
    const slot = months.find((x) => x.key === inv.date.slice(0, 7));
    if (slot) slot.income += v;
  }
  const mine = expenses.filter((e) => e.currency === currency && inRange(e.date, range));
  const byCategory: Record<string, number> = {};
  for (const e of mine) {
    const v = amountOf(e);
    spent += v;
    byCategory[e.category] = (byCategory[e.category] || 0) + v;
    const slot = months.find((x) => x.key === e.date.slice(0, 7));
    if (slot) slot.expenses += v;
  }
  const categories = Object.entries(byCategory)
    .map(([category, total]) => ({ category, total }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
  const top = mine.slice().sort((a, b) => amountOf(b) - amountOf(a)).slice(0, 5);
  return { income, spent, net: income - spent, months, categories, top };
}

// Ready-made ranges for the report. `today` is an ISO date.
export function presetRange(kind: 'month' | 'quarter' | 'year' | 'lastYear', today: string): DateRange {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) - 1;
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (kind === 'month') return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
  if (kind === 'quarter') return { from: iso(new Date(y, m - 2, 1)), to: iso(new Date(y, m + 1, 0)) };
  if (kind === 'lastYear') return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}
