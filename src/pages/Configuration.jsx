import { useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { currencyOptions, LANGUAGES } from '../lib/invoice.js';
import { Icon } from '../components/Icon.jsx';

export default function Configuration() {
  const { state, dispatch } = useStore();
  const [p, setP] = useState(() => structuredClone(state.profile));
  const [saved, setSaved] = useState(false);
  const fileRef = useRef(null);

  const set = (k) => (e) => { setP({ ...p, [k]: e.target.value }); setSaved(false); };
  const setNote = (code) => (e) => { setP({ ...p, defaultNotes: { ...p.defaultNotes, [code]: e.target.value } }); setSaved(false); };

  const onLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { alert('Please choose an image under 1.5 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => { setP((x) => ({ ...x, logo: reader.result })); setSaved(false); };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const save = (e) => {
    e.preventDefault();
    dispatch({ type: 'profile/update', patch: p });
    setSaved(true);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Configuration</h1>
          <p className="muted">Defaults used for every new invoice.</p>
        </div>
        <button className="btn primary" onClick={save}><Icon name="save" /> Save configuration</button>
      </header>

      <form className="card config-card" onSubmit={save}>
        <h3>Logo</h3>
        <div className="config-logo">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
          {p.logo ? <img src={p.logo} alt="Logo" /> : <span className="muted">No logo set</span>}
          <button type="button" className="btn small" onClick={() => fileRef.current.click()}>{p.logo ? 'Change' : 'Upload logo'}</button>
          {p.logo && <button type="button" className="btn small ghost" onClick={() => { setP({ ...p, logo: '' }); setSaved(false); }}>Remove</button>}
        </div>

        <h3>Business details</h3>
        <div className="form-grid">
          <label className="span-2">Business name<input value={p.name} onChange={set('name')} /></label>
          <label className="span-2">Street address<input value={p.address} onChange={set('address')} /></label>
          <label>City<input value={p.city} onChange={set('city')} /></label>
          <label>Postal code<input value={p.zip} onChange={set('zip')} /></label>
          <label>Country<input value={p.country} onChange={set('country')} /></label>
          <label>VAT ID<input value={p.vatId} onChange={set('vatId')} /></label>
          <label>Email<input type="email" value={p.email} onChange={set('email')} /></label>
        </div>

        <h3>Invoice defaults</h3>
        <div className="form-grid">
          <label>Language
            <select value={p.defaultLanguage} onChange={set('defaultLanguage')}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
          <label>Currency
            <select value={p.defaultCurrency} onChange={set('defaultCurrency')}>
              {currencyOptions(p.defaultCurrency).map((c) => <option key={c.code} value={c.code}>{c.name} - {c.code}</option>)}
            </select>
          </label>
          {LANGUAGES.map((l) => (
            <label key={l.code} className="span-2">Default note ({l.name})
              <textarea rows={3} value={p.defaultNotes[l.code] || ''} onChange={setNote(l.code)}
                placeholder="Payment details, thank-you note, etc." />
            </label>
          ))}
          <label className="span-2">Default footer
            <textarea rows={2} value={p.defaultFooter} onChange={set('defaultFooter')} />
          </label>
        </div>

        <div className="form-actions">
          {saved && <span className="muted small">Saved</span>}
          <button type="submit" className="btn primary"><Icon name="save" /> Save configuration</button>
        </div>
      </form>
    </div>
  );
}
