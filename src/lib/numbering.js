// Invoice numbers like INV-0007, or INV-2026-0007 when the year is included (the count then restarts each year).
export const DEFAULT_NUMBERING = { prefix: 'INV-', digits: 4, includeYear: false };

export function normalizeNumbering(n = {}) {
  const digits = Math.min(8, Math.max(1, parseInt(n.digits, 10) || DEFAULT_NUMBERING.digits));
  return {
    prefix: typeof n.prefix === 'string' ? n.prefix : DEFAULT_NUMBERING.prefix,
    digits,
    includeYear: Boolean(n.includeYear),
  };
}

const head = (numbering, year) => `${numbering.prefix}${numbering.includeYear ? `${year}-` : ''}`;

export function formatNumber(sequence, numbering, year) {
  const n = normalizeNumbering(numbering);
  return head(n, year) + String(sequence).padStart(n.digits, '0');
}

// The number after the highest existing one that uses the same prefix (and year). Starts at 1 when there is none.
export function nextNumber(invoices, numbering, isoDate) {
  const n = normalizeNumbering(numbering);
  const year = String(isoDate || '').slice(0, 4) || String(new Date().getFullYear());
  const start = head(n, year);
  let highest = 0;
  for (const inv of invoices) {
    const number = String(inv.number ?? '');
    if (!number.startsWith(start)) continue;
    const rest = number.slice(start.length);
    if (/^\d+$/.test(rest)) highest = Math.max(highest, parseInt(rest, 10));
  }
  return formatNumber(highest + 1, n, year);
}
