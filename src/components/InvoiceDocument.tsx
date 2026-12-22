import { forwardRef, type CSSProperties } from 'react';
import { periodText, dueDateFor, formatDate, labels, lineAmount, money, termsLabel, totals, unitLabel } from '@/lib/invoice';
import { tint } from '@/lib/color';
import { DEFAULT_COLOR } from '@/lib/state';
import type { Invoice } from '@/lib/types';

// Static, print-ready rendering of an invoice. Used for PDF export.
const InvoiceDocument = forwardRef<HTMLDivElement, { invoice: Invoice }>(function InvoiceDocument({ invoice }, ref) {
  const t = labels(invoice.language);
  const T = totals(invoice);
  const m = (v: number | string) => money(v, invoice.currency, invoice.language);
  const f = invoice.from;
  const c = invoice.client;
  const multiline = (parts: (string | undefined)[]) => parts.filter(Boolean).map((p, i) => <div key={i}>{p}</div>);

  const color = /^#[0-9a-f]{6}$/i.test(invoice.color || '') ? (invoice.color as string) : DEFAULT_COLOR;
  const vars = { '--doc-accent': color, '--doc-tint': tint(color, 0.12) } as CSSProperties;

  return (
    <div className={`doc doc-${invoice.style || 'classic'}`} style={vars} ref={ref}>
      <div className="doc-top">
        <div>
          <div className="doc-title">{t.invoice}</div>
          <div className="doc-number">{invoice.number}</div>
        </div>
        {invoice.logo ? <img className="doc-logo" src={invoice.logo} alt="" /> : <div />}
      </div>

      <div className="doc-parties">
        <div>
          <div className="doc-label">{t.from}</div>
          <div className="doc-strong">{f.name}</div>
          {multiline([f.address, [f.zip, f.city].filter(Boolean).join(' '), f.country])}
          {f.vatId && <div>{t.vatId}: {f.vatId}</div>}
        </div>
        <div>
          <div className="doc-label">{t.billTo}</div>
          {c ? (
            <>
              <div className="doc-strong">{c.name}</div>
              {multiline([c.contactName, c.address, [c.zip, c.city].filter(Boolean).join(' '), c.country, c.email])}
              {c.vatId && <div>{t.vatId}: {c.vatId}</div>}
            </>
          ) : <div>—</div>}
        </div>
        <div className="doc-meta">
          <div><span>{t.date}</span><b>{formatDate(invoice.date)}</b></div>
          <div><span>{t.terms}</span><b>{termsLabel(invoice)}</b></div>
          <div><span>{t.dueDate}</span><b>{formatDate(dueDateFor(invoice))}</b></div>
          <div><span>{t.currency}</span><b>{invoice.currency}</b></div>
          {invoice.poNumber && <div><span>{t.poNumber}</span><b>{invoice.poNumber}</b></div>}
        </div>
      </div>

      <table className="doc-items">
        <thead>
          <tr>
            <th>{t.description}</th>
            <th>{t.period}</th>
            <th className="num">{t.quantity}</th>
            <th>{t.unit}</th>
            <th className="num">{t.rate} ({invoice.currency})</th>
            <th className="num">{t.amount} ({invoice.currency})</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((it) => (
            <tr key={it.id}>
              <td className="pre">{it.description}</td>
              <td className="nowrap">{periodText(it)}</td>
              <td className="num">{Number(it.quantity) || 0}</td>
              <td>{unitLabel(it, invoice.language)}</td>
              <td className="num">{m(it.rate)}</td>
              <td className="num">{m(lineAmount(it))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="doc-totals">
        <div><span>{t.subtotal}</span><span>{m(T.subtotal)}</span></div>
        {T.taxes.map((tx) => (
          <div key={tx.id}><span>{tx.name || 'Tax'} ({Number(tx.rate) || 0}%)</span><span>{m(tx.amount)}</span></div>
        ))}
        <div className="doc-total"><span>{t.total} ({invoice.currency})</span><span>{m(T.total)}</span></div>
        {T.paid > 0 && <div><span>{t.paid}</span><span>−{m(T.paid)}</span></div>}
        <div className="doc-balance"><span>{t.balance}</span><span>{m(T.balance)}</span></div>
      </div>

      <div className="doc-bottom">
        {invoice.bank && (
          <div className="doc-note">
            <div className="doc-label">{t.paymentDetails}</div>
            <div className="pre">{invoice.bank}</div>
          </div>
        )}
        {invoice.note && (
          <div className="doc-note">
            <div className="doc-label">{t.note}</div>
            <div className="pre">{invoice.note}</div>
          </div>
        )}
        {invoice.signature && (
          <div className="doc-signature">
            <img src={invoice.signature} alt="" />
            <div className="doc-label">{t.signature}{f.name ? ` · ${f.name}` : ''}</div>
          </div>
        )}
        {invoice.footer && <div className="doc-footer pre">{invoice.footer}</div>}
      </div>
    </div>
  );
});

export default InvoiceDocument;
