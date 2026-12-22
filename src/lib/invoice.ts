import type { Amount, EffectiveStatus, Invoice, Item, Status } from './types';
import { uid } from './id';

// ---------- Currencies (full ISO 4217 list from the browser, with a fallback) ----------
const FALLBACK_CURRENCIES =
  'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL'.split(
    ' '
  );

export const CURRENCIES = (() => {
  let codes = FALLBACK_CURRENCIES;
  try {
    if (Intl.supportedValuesOf) {
      const all = Intl.supportedValuesOf('currency');
      if (all.length > 100) codes = all;
    }
  } catch {
    /* use fallback */
  }
  let names: Intl.DisplayNames | null;
  try {
    names = new Intl.DisplayNames(['en'], { type: 'currency' });
  } catch {
    names = null;
  }
  return codes
    // "Bosnia-Herzegovina Convertible Mark" is too long for the dropdowns.
    .map((code) => ({ code, name: code === 'BAM' ? 'BiH Convertible Mark' : (names ? names.of(code) : code) || code }))
    .sort((a, b) => a.code.localeCompare(b.code));
})();

export const POPULAR_CURRENCIES = ['USD', 'EUR', 'GBP', 'BAM', 'AUD', 'CAD', 'CHF', 'CZK', 'DKK', 'HKD', 'HUF', 'ILS', 'JPY', 'MXN', 'NOK', 'NZD', 'PLN', 'SEK', 'SGD'];

// Currencies offered in the app: BAM plus the five most-traded.
export const ALLOWED_CURRENCIES = ['BAM', 'EUR', 'USD', 'GBP', 'CHF', 'JPY'];
export const currencyOptions = (current?: string) =>
  [...ALLOWED_CURRENCIES, ...(current && !ALLOWED_CURRENCIES.includes(current) ? [current] : [])]
    .map((code) => CURRENCIES.find((c) => c.code === code) || { code, name: code });

// ---------- Languages / labels ----------
import { LANGUAGES, labels, localeFor } from './i18n';
export { LANGUAGES, labels, localeFor };

// ---------- Terms & units ----------
export const TERMS = [
  { value: 'receipt', label: 'Due on receipt' },
  { value: '7', label: 'Net 7 days' },
  { value: '15', label: 'Net 15 days' },
  { value: '30', label: 'Net 30 days' },
  { value: '45', label: 'Net 45 days' },
  { value: '60', label: 'Net 60 days' },
  { value: 'custom', label: 'Custom due date' },
];

export const UNITS = ['hrs', 'project'];

// ---------- Dates ----------
export const todayISO = () => new Date().toISOString().slice(0, 10);

export function addDays(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

// Same day in another month; the last day of the month when that day does not exist (31 Jan + 1 month = 28 Feb).
export function addMonthsISO(iso: string, months: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = total % 12;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return `${year}-${pad2(month + 1)}-${pad2(Math.min(d, lastDay))}`;
}

export function dueDateFor(inv: Pick<Invoice, 'terms' | 'customDueDate' | 'date'>) {
  if (inv.terms === 'custom') return inv.customDueDate || inv.date;
  if (inv.terms === 'receipt') return inv.date;
  return addDays(inv.date, parseInt(inv.terms, 10) || 0);
}

export function termOptionLabel(value: string, lang: string) {
  const t = labels(lang);
  if (value === 'receipt') return t.onReceipt;
  if (value === 'custom') return t.customDate;
  return `${t.net} ${value} ${t.days}`;
}

export function termsLabel(inv: Pick<Invoice, 'terms' | 'language'>) {
  const t = labels(inv.language);
  if (inv.terms === 'receipt') return t.onReceipt;
  if (inv.terms === 'custom') return '—';
  return `${inv.terms} ${t.days}`;
}

// Always dd/mm/yyyy, regardless of language or browser locale.
export function formatDate(iso?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
}

// ---------- Money ----------
export function money(value: Amount | undefined, currency = 'USD', lang = 'en') {
  const n = Number(value) || 0;
  try {
    return new Intl.NumberFormat(localeFor(lang), { style: 'currency', currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

const round2 = (n: Amount | undefined) => Math.round((Number(n) || 0) * 100) / 100;

export function lineAmount(item: Pick<Item, 'quantity' | 'rate'>) {
  return round2((Number(item.quantity) || 0) * (Number(item.rate) || 0));
}

export function totals(inv: Pick<Invoice, 'items' | 'taxes' | 'amountPaid'>) {
  const subtotal = round2(inv.items.reduce((s, it) => s + lineAmount(it), 0));
  const taxes = (inv.taxes || []).map((t) => ({ ...t, amount: round2((subtotal * (Number(t.rate) || 0)) / 100) }));
  const taxTotal = round2(taxes.reduce((s, t) => s + t.amount, 0));
  const total = round2(subtotal + taxTotal);
  const paid = round2(inv.amountPaid);
  return { subtotal, taxes, taxTotal, total, paid, balance: round2(total - paid) };
}

// ---------- Status ----------
export const STATUSES: Status[] = ['draft', 'sent', 'paid'];

export function effectiveStatus(inv: Pick<Invoice, 'status' | 'terms' | 'customDueDate' | 'date'>): EffectiveStatus {
  if (inv.status === 'sent' && dueDateFor(inv) < todayISO()) return 'overdue';
  return inv.status;
}

export function newItem(patch: Partial<Item> = {}): Item {
  return { id: uid(), description: '', quantity: 1, unit: 'hrs', rate: 0, dateFrom: '', dateTo: '', ...patch };
}

export function periodText(it: Pick<Item, 'dateFrom' | 'dateTo'>) {
  const a = formatDate(it.dateFrom), b = formatDate(it.dateTo);
  if (a && b) return a === b ? a : `${a} – ${b}`;
  return a || b || '';
}

export function unitLabel(item: Pick<Item, 'unit' | 'customUnit'>, lang: string) {
  const t = labels(lang);
  if (item.unit === 'hrs') return t.hour;
  if (item.unit === 'project') return t.project;
  return item.unit === 'custom' ? item.customUnit || '' : item.unit; // legacy units
}
