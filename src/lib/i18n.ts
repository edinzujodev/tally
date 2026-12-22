import type { LangCode } from './types';

// Invoice labels per language, as pipe-separated values in this key order:
export type Labels = Record<(typeof KEYS)[number], string>;
const KEYS = ['invoice', 'from', 'billTo', 'date', 'dueDate', 'terms', 'poNumber', 'description', 'quantity', 'unit',
  'rate', 'amount', 'subtotal', 'total', 'paid', 'balance', 'note', 'vatId', 'onReceipt', 'days', 'number', 'hour', 'project', 'net', 'customDate', 'period', 'to', 'currency', 'paymentDetails', 'signature'] as const;

const RAW: Record<string, [string, string]> = {
  'en-US': ['English', 'Invoice|From|Bill to|Date|Due date|Terms|PO number|Description|Qty|Unit|Rate|Amount|Subtotal|Total|Amount paid|Balance due|Note|VAT ID|Due on receipt|days|Invoice #|Hour|Service|Net|Custom due date|Period|To|Currency|Payment details|Signature'],
  'bs-BA': ['Bosanski', 'Faktura|Od|Za|Datum|Rok plaćanja|Uslovi|Broj narudžbe|Opis|Kol.|Jed.|Cijena|Iznos|Međuzbir|Ukupno|Plaćeno|Za platiti|Napomena|PDV broj|Po prijemu|dana|Faktura br.|Sat|Usluga|Rok|Datum po izboru|Period|Do|Valuta|Podaci za uplatu|Potpis'],
  'de-DE': ['Deutsch', 'Rechnung|Von|Rechnung an|Datum|Fälligkeitsdatum|Zahlungsbedingungen|Bestellnummer|Beschreibung|Menge|Einheit|Preis|Betrag|Zwischensumme|Gesamt|Bezahlt|Offener Betrag|Hinweis|USt-IdNr.|Zahlbar bei Erhalt|Tage|Rechnungsnr.|Stunde|Leistung|Netto|Individuelles Fälligkeitsdatum|Zeitraum|Bis|Währung|Zahlungsdaten|Unterschrift'],
  'fr-FR': ['Français', "Facture|De|Facturé à|Date|Date d'échéance|Conditions|N° de commande|Description|Qté|Unité|Prix|Montant|Sous-total|Total|Montant payé|Solde dû|Note|N° de TVA|Dû à réception|jours|Facture n°|Heure|Service|Net|Date d'échéance personnalisée|Période|Au|Devise|Coordonnées de paiement|Signature"],
  'es-ES': ['Español', 'Factura|De|Facturar a|Fecha|Fecha de vencimiento|Condiciones|N.º de pedido|Descripción|Cant.|Unidad|Precio|Importe|Subtotal|Total|Importe pagado|Saldo pendiente|Nota|NIF-IVA|Pago al recibir|días|Factura n.º|Hora|Servicio|Neto|Fecha de vencimiento personalizada|Periodo|Hasta|Moneda|Datos de pago|Firma'],
};

export const LANGUAGES = Object.entries(RAW).map(([code, [name]]) => ({ code, name, locale: code }));

const TABLE: Record<string, Labels> = Object.fromEntries(
  Object.entries(RAW).map(([code, [, s]]) => {
    const vals = s.split('|');
    return [code, Object.fromEntries(KEYS.map((k, i) => [k, vals[i]])) as Labels];
  })
);

// Short codes from the first version map onto the new ones.
// Any code that starts with a supported language (bs, de, fr, es) maps to it; everything else is English.
export const normLang = (code?: string): LangCode => {
  if (code && TABLE[code]) return code as LangCode;
  const short = String(code || '').slice(0, 2).toLowerCase();
  return (Object.keys(TABLE).find((c) => c.startsWith(short + '-')) || 'en-US') as LangCode;
};
export const labels = (code?: string) => TABLE[normLang(code)];
export const localeFor = (code?: string) => normLang(code);
