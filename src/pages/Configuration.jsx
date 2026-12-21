import { useRef, useState } from 'react';
import { resetStorageChoice, uid, useStore } from '../lib/store.jsx';
import { useTr } from '../lib/ui.js';
import { currencyOptions, LANGUAGES, todayISO } from '../lib/invoice.js';
import { downloadFile, exportJson, invoicesCsv, parseBackup } from '../lib/data.js';
import { formatNumber } from '../lib/numbering.js';
import { hydrate } from '../lib/state.js';
import { Icon } from '../components/Icon.jsx';

export default function Configuration() {
  const { state, dispatch, mode } = useStore();
  const tr = useTr();
  const [p, setP] = useState(() => structuredClone(state.profile));
  const [saved, setSaved] = useState(false);
  const logoRef = useRef(null);
  const importRef = useRef(null);

  const change = (patch) => { setP((x) => ({ ...x, ...patch })); setSaved(false); };
  const set = (k) => (e) => change({ [k]: e.target.value });
  const setNote = (code) => (e) => change({ defaultNotes: { ...p.defaultNotes, [code]: e.target.value } });
  const setNumbering = (patch) => change({ numbering: { ...p.numbering, ...patch } });
  const setPreset = (id, patch) => change({ taxPresets: p.taxPresets.map((x) => (x.id === id ? { ...x, ...patch } : x)) });

  // The interface language applies straight away, without waiting for Save.
  const setUiLanguage = (e) => {
    change({ uiLanguage: e.target.value });
    dispatch({ type: 'profile/update', patch: { uiLanguage: e.target.value } });
  };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { alert(tr('Please choose an image under 1.5 MB.')); return; }
    const reader = new FileReader();
    reader.onload = () => change({ logo: reader.result });
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const save = (e) => {
    e.preventDefault();
    dispatch({ type: 'profile/update', patch: p });
    setSaved(true);
  };

  const exportBackup = () => downloadFile(`tally-backup-${todayISO()}.json`, exportJson(state), 'application/json');
  const exportCsv = () => downloadFile(`tally-invoices-${todayISO()}.csv`, '\ufeff' + invoicesCsv(state.invoices), 'text/csv;charset=utf-8');

  const importBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = parseBackup(await file.text());
    if (result.error) { alert(tr(result.error)); return; }
    const { clients, invoices } = result.data;
    if (!confirm(tr('Replace all current data with this backup ({clients} clients, {invoices} invoices)? This cannot be undone.', { clients: clients.length, invoices: invoices.length }))) return;
    dispatch({ type: 'data/import', data: result.data });
    setP(structuredClone(hydrate(result.data).profile));
    setSaved(false);
  };

  const year = String(new Date().getFullYear());

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{tr('Configuration')}</h1>
          <p className="muted">{tr('Defaults used for every new invoice.')}</p>
        </div>
        <button className="btn primary" onClick={save}><Icon name="save" /> {tr('Save configuration')}</button>
      </header>

      <form className="card config-card" onSubmit={save}>
        <h3>{tr('Interface language')}</h3>
        <div className="form-grid">
          <label>{tr('Language of the app')}
            <select value={p.uiLanguage} onChange={setUiLanguage}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
        </div>

        <h3>{tr('Logo')}</h3>
        <div className="config-logo">
          <input ref={logoRef} type="file" accept="image/*" hidden onChange={onLogo} />
          {p.logo ? <img src={p.logo} alt="Logo" /> : <span className="muted">{tr('No logo set')}</span>}
          <button type="button" className="btn small" onClick={() => logoRef.current.click()}>{p.logo ? tr('Change') : tr('Upload logo')}</button>
          {p.logo && <button type="button" className="btn small ghost" onClick={() => change({ logo: '' })}>{tr('Remove')}</button>}
        </div>

        <h3>{tr('Business details')}</h3>
        <div className="form-grid">
          <label className="span-2">{tr('Business name')}<input value={p.name} onChange={set('name')} /></label>
          <label className="span-2">{tr('Street address')}<input value={p.address} onChange={set('address')} /></label>
          <label>{tr('City')}<input value={p.city} onChange={set('city')} /></label>
          <label>{tr('Postal code')}<input value={p.zip} onChange={set('zip')} /></label>
          <label>{tr('Country')}<input value={p.country} onChange={set('country')} /></label>
          <label>{tr('VAT ID')}<input value={p.vatId} onChange={set('vatId')} /></label>
          <label>{tr('Email')}<input type="email" value={p.email} onChange={set('email')} /></label>
          <label className="span-2">{tr('Payment details (bank account, IBAN)')}
            <textarea rows={3} value={p.bankDetails} onChange={set('bankDetails')}
              placeholder={tr('Shown on every invoice, e.g. bank name, IBAN, SWIFT')} />
          </label>
        </div>

        <h3>{tr('Invoice defaults')}</h3>
        <div className="form-grid">
          <label>{tr('Invoice language')}
            <select value={p.defaultLanguage} onChange={set('defaultLanguage')}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
          <label>{tr('Currency')}
            <select value={p.defaultCurrency} onChange={set('defaultCurrency')}>
              {currencyOptions(p.defaultCurrency).map((c) => <option key={c.code} value={c.code}>{c.name} - {c.code}</option>)}
            </select>
          </label>
          {LANGUAGES.map((l) => (
            <label key={l.code} className="span-2">{tr('Default note ({language})', { language: l.name })}
              <textarea rows={3} value={p.defaultNotes[l.code] || ''} onChange={setNote(l.code)}
                placeholder={tr('Payment details, thank-you note, etc.')} />
            </label>
          ))}
          <label className="span-2">{tr('Default footer')}
            <textarea rows={2} value={p.defaultFooter} onChange={set('defaultFooter')} />
          </label>
        </div>

        <h3>{tr('Invoice numbers')}</h3>
        <div className="form-grid">
          <label>{tr('Prefix')}<input value={p.numbering.prefix} onChange={(e) => setNumbering({ prefix: e.target.value })} /></label>
          <label>{tr('Digits')}
            <input type="number" min="1" max="8" value={p.numbering.digits} onChange={(e) => setNumbering({ digits: e.target.value })} />
          </label>
          <label className="check span-2">
            <input type="checkbox" checked={p.numbering.includeYear} onChange={(e) => setNumbering({ includeYear: e.target.checked })} />
            {tr('Include the year and start again at 1 every year')}
          </label>
          <p className="muted small span-2">{tr('Next numbers look like')} <b>{formatNumber(1, p.numbering, year)}</b>, <b>{formatNumber(2, p.numbering, year)}</b></p>
        </div>

        <h3>{tr('Tax presets')}</h3>
        <div className="preset-list">
          {p.taxPresets.length === 0 && <p className="muted small">{tr('Add the taxes you charge often, such as VAT. They become one-click buttons on the invoice.')}</p>}
          {p.taxPresets.map((x) => (
            <div className="preset-row" key={x.id}>
              <input value={x.name} placeholder={tr('Tax name')} onChange={(e) => setPreset(x.id, { name: e.target.value })} />
              <input type="number" step="any" min="0" value={x.rate} onChange={(e) => setPreset(x.id, { rate: e.target.value })} />
              <span>%</span>
              <button type="button" className="btn-icon danger" title={tr('Remove')} onClick={() => change({ taxPresets: p.taxPresets.filter((y) => y.id !== x.id) })}>
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
          <button type="button" className="btn small" onClick={() => change({ taxPresets: [...p.taxPresets, { id: uid(), name: 'PDV', rate: 17 }] })}>
            <Icon name="plus" size={14} /> {tr('Add tax preset')}
          </button>
        </div>

        <div className="form-actions">
          {saved && <span className="muted small">{tr('Saved')}</span>}
          <button type="submit" className="btn primary"><Icon name="save" /> {tr('Save configuration')}</button>
        </div>
      </form>

      <div className="card config-card data-card">
        <h3>{tr('Your data')}</h3>
        <p><b>{tr('Where your data is kept')}:</b> {mode === 'server' ? tr('Database on this computer (SQLite)') : tr('This browser only')}</p>
        <p className="muted small">
          {mode === 'server'
            ? tr('Your data is saved in the database on this computer. A copy is also kept automatically once a day in data/backups (the last 14 days).')
            : tr('Your data is saved in this browser only. Download a backup now and then.')}
        </p>
        <div className="data-actions">
          <button className="btn" onClick={exportBackup}><Icon name="download" /> {tr('Download backup (JSON)')}</button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
          <button className="btn" onClick={() => importRef.current.click()}><Icon name="upload" /> {tr('Restore from backup…')}</button>
          {import.meta.env.VITE_STORAGE !== 'browser' && <button className="btn" onClick={() => { if (confirm(tr('Download a backup first. Your data is not moved automatically: after switching, restore the backup here.'))) resetStorageChoice(); }}>{tr('Change…')}</button>}
          <button className="btn" onClick={exportCsv} disabled={state.invoices.length === 0}><Icon name="download" /> {tr('Export invoices (CSV)')}</button>
        </div>
      </div>
    </div>
  );
}
