import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { formatInvoiceNumber, nextNumberFor, uid, useStore } from '../lib/store.jsx';
import {
   LANGUAGES, STATUSES, TERMS, UNITS, unitLabel, termOptionLabel, periodText, dueDateFor, effectiveStatus, formatDate, labels, lineAmount,
  money, newItem, todayISO, totals,
} from '../lib/invoice.js';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';
import { bs as bsLocale } from 'date-fns/locale/bs';
import { enGB } from 'date-fns/locale/en-GB';
import { normLang } from '../lib/i18n.js';
import { exportElementToPdf } from '../lib/pdf.js';
import InvoiceDocument from '../components/InvoiceDocument.jsx';
import ClientForm from '../components/ClientForm.jsx';
import Modal from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';

const snapshotProfile = (p) => ({
  name: p.name, address: p.address, city: p.city, zip: p.zip, country: p.country, vatId: p.vatId,
});

// Hourly lines always take the client's hourly rate (lines imported from tracked time keep their own rate).
function withRate(items, client) {
  const rate = Number(client?.hourlyRate) || 0;
  if (!rate) return items;
  return items.map((it) => (it.unit === 'hrs' && !it.timeEntryId ? { ...it, rate } : it));
}

const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromISO = (iso) => (iso ? new Date(iso + 'T00:00:00') : undefined);

// A textarea that grows to fit its text, so long descriptions are never cut off.
function AutoGrow(props) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [props.value]);
  return <textarea ref={ref} {...props} />;
}

function PeriodPicker({ item, t, lang, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const text = periodText(item);
  const selected = { from: fromISO(item.dateFrom), to: fromISO(item.dateTo) };
  const pick = (range, day) => {
    // Click 1 sets the start; click 2 sets the end (same day twice = single day).
    const from = fromISO(item.dateFrom), to = fromISO(item.dateTo);
    if (from && !to && day) {
      const [a, b] = day < from ? [day, from] : [from, day];
      onChange({ dateFrom: toISO(a), dateTo: toISO(b) });
      setOpen(false);
    } else if (day) {
      onChange({ dateFrom: toISO(day), dateTo: '' });
    }
  };
  return (
    <div className="period-pick" ref={ref}>
      <button type="button" className={'ix period-btn' + (text ? '' : ' empty')} onClick={() => setOpen(!open)}>
        {text || 'dd/mm/yyyy – dd/mm/yyyy'}
      </button>
      {open && (
        <div className="period-pop">
          <DayPicker mode="range" selected={selected} onSelect={pick} locale={normLang(lang) === 'bs-BA' ? bsLocale : enGB}
            weekStartsOn={1} defaultMonth={selected.from || new Date()} showOutsideDays />
          <div className="period-foot">
            <span className="muted small">{item.dateFrom && !item.dateTo ? t.to + '…' : ''}</span>
            <button type="button" className="btn small ghost" onClick={() => { onChange({ dateFrom: '', dateTo: '' }); setOpen(false); }}>Clear</button>
          </div>
        </div>
      )}
    </div>
  );
}

const dayISO = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function blankInvoice(state) {
  const p = state.profile;
  return {
    id: uid(),
    number: formatInvoiceNumber(nextNumberFor(state)),
    status: 'draft',
    language: p.defaultLanguage || 'en-US',
    currency: p.defaultCurrency || 'BAM',
    date: todayISO(),
    terms: '15',
    customDueDate: '',
    poNumber: '',
    clientId: '',
    client: null,
    from: snapshotProfile(p),
    items: [newItem()],
    taxes: [],
    amountPaid: 0,
    note: (p.defaultNotes || {})[p.defaultLanguage || 'en-US'] || '',
    footer: p.defaultFooter || '',
    logo: p.logo || '',
    createdAt: Date.now(),
  };
}

export default function InvoiceEditor() {
  const { id } = useParams();
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const existing = id ? state.invoices.find((i) => i.id === id) : null;

  const [inv, setInv] = useState(() => {
    if (existing) return structuredClone(existing);
    const draft = blankInvoice(state);
    const cid = params.get('client');
    const client = cid && state.clients.find((c) => c.id === cid);
    if (client) Object.assign(draft, { clientId: client.id, client: { ...client }, currency: client.currency || draft.currency, items: withRate(draft.items, client) });
    const entryIds = location.state?.timeEntryIds;
    if (entryIds?.length) {
      const entries = state.timeEntries.filter((t) => entryIds.includes(t.id));
      draft.items = entries.map((t) =>
        newItem({
          description: t.description,
          quantity: Math.round((t.seconds / 3600) * 100) / 100,
          unit: 'hrs',
          dateFrom: dayISO(t.start),
          dateTo: dayISO(t.end),
          rate: t.rate || 0,
          timeEntryId: t.id,
        })
      );
      const ec = entries.find((e) => e.clientId)?.clientId;
      const c2 = ec && state.clients.find((c) => c.id === ec);
      if (c2 && !client) Object.assign(draft, { clientId: c2.id, client: { ...c2 }, currency: c2.currency || draft.currency });
    }
    return draft;
  });
  const [dirty, setDirty] = useState(!existing);
  const [clientModal, setClientModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(location.state?.toast || '');
  const docRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  if (id && !existing) {
    return (
      <div className="page"><div className="empty card"><h3>Invoice not found</h3><Link className="btn primary" to="/">Back to dashboard</Link></div></div>
    );
  }

  const t = labels(inv.language);
  const T = totals(inv);
  const m = (v) => money(v, inv.currency, inv.language);
  const update = (patch) => { setInv((x) => ({ ...x, ...patch })); setDirty(true); };
  const updateFrom = (k) => (e) => update({ from: { ...inv.from, [k]: e.target.value } });
  const updateItem = (itemId, patch) => update({ items: inv.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) });
  // Switching to Hour pulls the client's hourly rate; switching away drops it if it was that auto-filled rate.
  const changeUnit = (it, unit) => {
    const hourly = Number(inv.client?.hourlyRate) || 0;
    const patch = { unit };
    if (unit === 'hrs' && hourly && !Number(it.rate)) patch.rate = hourly;
    else if (unit === 'hrs' && hourly && it.unit !== 'hrs') patch.rate = hourly;
    else if (unit !== 'hrs' && hourly && Number(it.rate) === hourly) patch.rate = 0;
    updateItem(it.id, patch);
  };
  const removeItem = (itemId) => update({ items: inv.items.filter((it) => it.id !== itemId) });
  const updateTax = (taxId, patch) => update({ taxes: inv.taxes.map((x) => (x.id === taxId ? { ...x, ...patch } : x)) });

  const changeLanguage = (lang) => {
    const notes = state.profile.defaultNotes || {};
    const untouched = !inv.note || Object.values(notes).includes(inv.note);
    update({ language: lang, ...(untouched ? { note: notes[lang] || '' } : {}) });
  };

  const pickClient = (cid) => {
    if (cid === '__new') return setClientModal(true);
    const c = state.clients.find((x) => x.id === cid);
    update({ clientId: c?.id || '', client: c ? { ...c } : null, items: withRate(inv.items, c), ...(c?.currency ? { currency: c.currency } : {}) });
  };

  const createClient = (client) => {
    dispatch({ type: 'client/save', client });
    update({ clientId: client.id, client: { ...client }, items: withRate(inv.items, client), ...(client.currency ? { currency: client.currency } : {}) });
    setClientModal(false);
  };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { alert('Please choose an image under 1.5 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      update({ logo: reader.result });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const save = (patch = {}) => {
    const toSave = { ...inv, ...patch, updatedAt: Date.now() };
    toSave.items = toSave.items.filter((it) => it.description.trim() || Number(it.rate) || toSave.items.length === 1);
    setInv(toSave);
    dispatch({ type: 'invoice/save', invoice: toSave });
    setDirty(false);
    if (!id) navigate(`/invoices/${toSave.id}`, { replace: true, state: { toast: 'Invoice saved' } });
    else setToast('Invoice saved');
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      await exportElementToPdf(docRef.current, `${inv.number || 'invoice'}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Could not create the PDF: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!confirm(`Delete invoice ${inv.number}? This cannot be undone.`)) return;
    dispatch({ type: 'invoice/delete', id: inv.id });
    navigate('/');
  };

  const duplicate = () => {
    const copy = {
      ...structuredClone(inv), id: uid(), number: formatInvoiceNumber(nextNumberFor(state)), status: 'draft',
      date: todayISO(), amountPaid: 0, createdAt: Date.now(),
      items: inv.items.map((it) => ({ ...it, id: uid(), timeEntryId: undefined })),
    };
    dispatch({ type: 'invoice/save', invoice: copy });
    navigate(`/invoices/${copy.id}`, { state: { toast: 'Duplicated as a new draft' } });
  };

  const status = effectiveStatus(inv);

  return (
    <div className="page editor-page">
      <div className="editor-bar">
        <div className="editor-bar-left">
          <Link to="/" className="btn ghost small">← Dashboard</Link>
          <div className="editor-title">
            <span className="editor-number">{inv.number}</span>
            <span className={`pill status-${status}`}>{status}</span>
            {dirty && <span className="unsaved"><i /> Unsaved changes</span>}
          </div>
        </div>
        <div className="editor-bar-right">
          <button className="btn" onClick={exportPdf} disabled={busy}><Icon name="download" /> {busy ? 'Exporting…' : 'PDF'}</button>
          <button className="btn primary" onClick={() => save()}><Icon name="save" /> Save</button>
        </div>
      </div>

      <div className="paper">
        {/* Settings strip: editor only, not part of the PDF (PDF renders InvoiceDocument) */}
        <div className="paper-settings">
          <label className="inline-field">Status
              <select value={inv.status} onChange={(e) => update({ status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
              </select>
            </label>
            <label className="inline-field">Language
              <select value={inv.language} onChange={(e) => changeLanguage(e.target.value)}>
                {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </label>
            <div className="inline-field">Currency
              <div className="readonly" title="Set on the client">{inv.currency}{inv.client ? '' : ' (pick a client)'}</div>
            </div>
        </div>

        {/* From + logo */}
        <div className="paper-row">
          <div className="from-block">
            <div className="field-label">{t.from}</div>
            <input className="ix ix-strong" value={inv.from.name} onChange={updateFrom('name')} placeholder="Business name" />
            <input className="ix" value={inv.from.address} onChange={updateFrom('address')} placeholder="Street address" />
            <div className="ix-pair">
              <input className="ix" value={inv.from.city} onChange={updateFrom('city')} placeholder="City" />
              <input className="ix" value={inv.from.zip} onChange={updateFrom('zip')} placeholder="Postal code" />
            </div>
            <input className="ix" value={inv.from.country} onChange={updateFrom('country')} placeholder="Country" />
            <div className="ix-prefixed"><span>{t.vatId}</span><input className="ix" value={inv.from.vatId} onChange={updateFrom('vatId')} placeholder="VAT ID" /></div>
          </div>
          <div className="logo-block">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
            {inv.logo ? (
              <div className="logo-preview">
                <img src={inv.logo} alt="Logo" />
                <div className="logo-actions">
                  <button className="btn small ghost" onClick={() => fileRef.current.click()}>Change</button>
                  <button className="btn small ghost" onClick={() => update({ logo: '' })}>Remove</button>
                </div>
              </div>
            ) : (
              <button className="logo-drop" onClick={() => fileRef.current.click()}>
                <Icon name="upload" size={22} />
                <span>Upload logo</span>
                <small>PNG, JPG or SVG</small>
              </button>
            )}
          </div>
        </div>

        <div className="paper-title">
          <h2>{t.invoice}</h2>
        </div>

        {/* To + meta */}
        <div className="paper-row">
          <div className="to-block">
            <div className="field-label">{t.billTo}</div>
            <select className="client-select" value={inv.clientId} onChange={(e) => pickClient(e.target.value)}>
              <option value="">Choose a client…</option>
              {state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="__new">+ Create new client</option>
            </select>
            {inv.client ? (
              <div className="client-card">
                <div className="strong">{inv.client.name}</div>
                {inv.client.contactName && <div>{inv.client.contactName}</div>}
                {inv.client.address && <div>{inv.client.address}</div>}
                {(inv.client.zip || inv.client.city) && <div>{[inv.client.zip, inv.client.city].filter(Boolean).join(' ')}</div>}
                {inv.client.country && <div>{inv.client.country}</div>}
                {inv.client.email && <div className="muted">{inv.client.email}</div>}
                {inv.client.vatId && <div className="muted">{t.vatId}: {inv.client.vatId}</div>}
              </div>
            ) : (
              <p className="muted small">Pick an existing client or create a new one.</p>
            )}
          </div>
          <div className="meta-block">
            <label>{t.number}<input value={inv.number} onChange={(e) => update({ number: e.target.value })} /></label>
            <label>{t.date}<input type="date" value={inv.date} onChange={(e) => update({ date: e.target.value })} /></label>
            <label>{t.terms}
              <select value={inv.terms} onChange={(e) => update({ terms: e.target.value, customDueDate: e.target.value === 'custom' ? inv.customDueDate || dueDateFor(inv) : inv.customDueDate })}>
                {TERMS.map((x) => <option key={x.value} value={x.value}>{termOptionLabel(x.value, inv.language)}</option>)}
              </select>
            </label>
            <label>{t.dueDate}
              {inv.terms === 'custom'
                ? <input type="date" value={inv.customDueDate} onChange={(e) => update({ customDueDate: e.target.value })} />
                : <div className="readonly">{formatDate(dueDateFor(inv), inv.language)}</div>}
            </label>
            <label>{t.poNumber}<input value={inv.poNumber} onChange={(e) => update({ poNumber: e.target.value })} placeholder="Optional" /></label>
          </div>
        </div>

        {/* Line items */}
        <div className="items">
          <div className="items-head">
            <span>{t.description}</span><span>{t.period}</span><span className="num">{t.quantity}</span><span>{t.unit}</span>
            <span className="num">{t.rate}</span><span className="num">{t.amount}</span><span />
          </div>
          {inv.items.map((it) => (
            <div className="item-row" key={it.id}>
              <AutoGrow rows={1} className="ix" placeholder="Item or service description" value={it.description}
                onChange={(e) => updateItem(it.id, { description: e.target.value })} />
              <PeriodPicker item={it} t={t} lang={inv.language} onChange={(patch) => updateItem(it.id, patch)} />
              <input className="ix num" type="number" min="0" step="any" value={it.quantity}
                onChange={(e) => updateItem(it.id, { quantity: e.target.value })} />
              <div className="unit-cell">
                <select className="ix" value={it.unit} onChange={(e) => changeUnit(it, e.target.value)}>
                  {UNITS.map((u) => <option key={u} value={u}>{unitLabel({ unit: u }, inv.language)}</option>)}
                  {!UNITS.includes(it.unit) && <option value={it.unit}>{unitLabel(it, inv.language) || '—'}</option>}
                </select>
              </div>
              <input className="ix num" type="number" min="0" step="any" value={it.rate}
                onChange={(e) => updateItem(it.id, { rate: e.target.value })} />
              <div className="num amount">{m(lineAmount(it))}</div>
              <button className="btn-icon danger" title="Remove line" onClick={() => removeItem(it.id)} disabled={inv.items.length === 1}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          ))}
          <button className="btn ghost add-line" onClick={() => update({ items: [...inv.items, newItem()] })}>
            <Icon name="plus" /> New line
          </button>
        </div>

        {/* Totals */}
        <div className="totals">
          <div className="trow"><span>{t.subtotal}</span><span>{m(T.subtotal)}</span></div>
          {inv.taxes.map((tx) => (
            <div className="trow tax-row" key={tx.id}>
              <span className="tax-inputs">
                <input className="ix" value={tx.name} placeholder="Tax name" onChange={(e) => updateTax(tx.id, { name: e.target.value })} />
                <input className="ix num pct" type="number" step="any" value={tx.rate} onChange={(e) => updateTax(tx.id, { rate: e.target.value })} />%
                <button className="btn-icon danger" onClick={() => update({ taxes: inv.taxes.filter((x) => x.id !== tx.id) })} title="Remove tax"><Icon name="x" size={14} /></button>
              </span>
              <span>{m(T.taxes.find((x) => x.id === tx.id)?.amount)}</span>
            </div>
          ))}
          <button className="link-btn" onClick={() => update({ taxes: [...inv.taxes, { id: uid(), name: 'VAT', rate: 17 }] })}>+ Add tax</button>
          <div className="trow total"><span>{t.total}</span><span>{m(T.total)}</span></div>
          <div className="trow">
            <span>{t.paid}</span>
            <input className="ix num paid" type="number" min="0" step="any" value={inv.amountPaid} onChange={(e) => update({ amountPaid: e.target.value })} />
          </div>
          <div className="trow balance"><span>{t.balance}</span><span>{m(T.balance)}</span></div>
        </div>

        {/* Note + footer */}
        <div className="note-block">
          <div className="field-label">{t.note}</div>
          <textarea className="ix boxed" rows={3} value={inv.note} placeholder="Payment details, thank-you note, etc."
            onChange={(e) => update({ note: e.target.value })} />
        </div>
        <div className="footer-block">
          <textarea className="ix center" rows={2} value={inv.footer} placeholder="Footer (e.g. Email: you@example.com)"
            onChange={(e) => update({ footer: e.target.value })} />
        </div>
      </div>

      <div className="editor-foot">
        <Link className="btn ghost small" to="/configuration">Edit defaults in Configuration</Link>
        <span className="grow" />
        {existing && <button className="btn ghost small" onClick={duplicate}><Icon name="copy" /> Duplicate</button>}
        {existing && inv.status !== 'paid' && (
          <button className="btn ghost small" onClick={() => save({ status: 'paid', amountPaid: T.total })}><Icon name="check" /> Mark paid</button>
        )}
        {existing && <button className="btn ghost small danger" onClick={remove}><Icon name="trash" /> Delete</button>}
      </div>

      {/* Off-screen render for PDF export */}
      <div className="offscreen" aria-hidden="true">
        <InvoiceDocument ref={docRef} invoice={inv} />
      </div>

      {clientModal && (
        <Modal title="New client" onClose={() => setClientModal(false)}>
          <ClientForm onSave={createClient} onCancel={() => setClientModal(false)} submitLabel="Create & use client" />
        </Modal>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
