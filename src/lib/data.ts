import type { AppData, Invoice } from './types';
import { dueDateFor, effectiveStatus, totals } from './invoice';

// ---------- Backup file (JSON) ----------
export function exportJson(state: AppData, now = new Date()) {
  const { profile, clients, invoices, expenses } = state;
  return JSON.stringify({ app: 'tally', version: 1, exportedAt: now.toISOString(), data: { profile, clients, invoices, expenses } }, null, 2);
}

// Reads a backup file. Returns { data } or { error }; nothing is changed until the caller applies it.
export function parseBackup(text: string): { data: AppData } | { error: string } {
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'This is not a valid backup file.' };
  }
  const data = parsed?.data ?? parsed;
  if (!data || typeof data.profile !== 'object' || data.profile === null || Array.isArray(data.profile)) {
    return { error: 'This file does not look like a Tally backup.' };
  }
  if (!Array.isArray(data.clients) || !Array.isArray(data.invoices)) {
    return { error: 'This file does not look like a Tally backup.' };
  }
  if (data.expenses !== undefined && !Array.isArray(data.expenses)) return { error: 'This file does not look like a Tally backup.' };
  for (const list of [data.clients, data.invoices, data.expenses ?? []]) {
    const seen = new Set<string>();
    for (const item of list) {
      if (!item || (typeof item.id !== 'string' && typeof item.id !== 'number')) return { error: 'The backup has an entry without an id.' };
      if (seen.has(String(item.id))) return { error: 'The backup has the same id twice.' };
      seen.add(String(item.id));
    }
  }
  return { data: { profile: data.profile, clients: data.clients, invoices: data.invoices, expenses: data.expenses ?? [] } };
}

// ---------- Spreadsheet (CSV) ----------
function cell(value: unknown) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`; // stops spreadsheets running it as a formula
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_HEADER = ['Number', 'Date', 'Due date', 'Status', 'Client', 'Currency', 'Subtotal', 'Tax', 'Total', 'Paid', 'Balance'];

export function invoicesCsv(invoices: Invoice[]) {
  const rows = invoices.map((inv) => {
    const T = totals(inv);
    return [
      inv.number, inv.date, dueDateFor(inv), effectiveStatus(inv), inv.client?.name ?? '', inv.currency,
      T.subtotal.toFixed(2), T.taxTotal.toFixed(2), T.total.toFixed(2), T.paid.toFixed(2), T.balance.toFixed(2),
    ];
  });
  return [CSV_HEADER, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

// ---------- Saving a file from the browser ----------
export function downloadFile(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
