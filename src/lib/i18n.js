// Invoice labels per language, as pipe-separated values in this key order:
const KEYS = ['invoice', 'from', 'billTo', 'date', 'dueDate', 'terms', 'poNumber', 'description', 'quantity', 'unit',
  'rate', 'amount', 'subtotal', 'total', 'paid', 'balance', 'note', 'vatId', 'onReceipt', 'days', 'number', 'hour', 'project', 'net', 'customDate', 'period', 'to', 'currency', 'paymentDetails'];

const RAW = {
  'en-US': ['English', 'Invoice|From|Bill to|Date|Due date|Terms|PO number|Description|Qty|Unit|Rate|Amount|Subtotal|Total|Amount paid|Balance due|Note|VAT ID|Due on receipt|days|Invoice #|Hour|Service|Net|Custom due date|Period|To|Currency|Payment details'],
  'bs-BA': ['Bosanski', 'Faktura|Od|Za|Datum|Rok plaćanja|Uslovi|Broj narudžbe|Opis|Kol.|Jed.|Cijena|Iznos|Međuzbir|Ukupno|Plaćeno|Za platiti|Napomena|PDV broj|Po prijemu|dana|Faktura br.|Sat|Usluga|Rok|Datum po izboru|Period|Do|Valuta|Podaci za uplatu'],
};

export const LANGUAGES = Object.entries(RAW).map(([code, [name]]) => ({ code, name, locale: code }));

const TABLE = Object.fromEntries(
  Object.entries(RAW).map(([code, [, s]]) => {
    const vals = s.split('|');
    return [code, Object.fromEntries(KEYS.map((k, i) => [k, vals[i]]))];
  })
);

// Short codes from the first version map onto the new ones.
export const normLang = (code) => (TABLE[code] ? code : String(code || '').startsWith('bs') ? 'bs-BA' : 'en-US');
export const labels = (code) => TABLE[normLang(code)];
export const localeFor = (code) => normLang(code);
