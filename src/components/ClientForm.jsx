import { useState } from 'react';
import { uid, useStore } from '../lib/store.jsx';
import { currencyOptions } from '../lib/invoice.js';

export const emptyClient = () => ({
  id: uid(), name: '', contactName: '', email: '', phone: '', address: '', city: '', zip: '', country: '',
  vatId: '', hourlyRate: '', currency: '', notes: '', createdAt: Date.now(),
});

export default function ClientForm({ initial, onSave, onCancel, submitLabel = 'Save client' }) {
  const { state } = useStore();
  const defCur = state.profile.defaultCurrency || 'BAM';
  const [c, setC] = useState(() => ({ ...(initial || emptyClient()), currency: (initial || {}).currency || defCur }));
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    if (!c.name.trim()) return;
    onSave({ ...c, name: c.name.trim() });
  };
  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="span-2">Company / client name *<input autoFocus required value={c.name} onChange={set('name')} placeholder="Acme d.o.o." /></label>
      <label>Contact person<input value={c.contactName} onChange={set('contactName')} /></label>
      <label>Email<input type="email" value={c.email} onChange={set('email')} /></label>
      <label>Phone<input value={c.phone} onChange={set('phone')} /></label>
      <label>VAT ID<input value={c.vatId} onChange={set('vatId')} /></label>
      <label className="span-2">Street address<input value={c.address} onChange={set('address')} /></label>
      <label>City<input value={c.city} onChange={set('city')} /></label>
      <label>Postal code<input value={c.zip} onChange={set('zip')} /></label>
      <label>Country<input value={c.country} onChange={set('country')} /></label>
      <label>Hourly rate
        <input type="number" min="0" step="any" value={c.hourlyRate ?? ''} onChange={set('hourlyRate')} placeholder="0.00" />
      </label>
      <label>Currency
        <select value={c.currency} onChange={set('currency')}>
          {currencyOptions(c.currency).map((cur) => <option key={cur.code} value={cur.code}>{cur.code} · {cur.name}</option>)}
        </select>
      </label>
      <label className="span-2">Notes<textarea rows={2} value={c.notes} onChange={set('notes')} /></label>
      <div className="span-2 form-actions">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn primary">{submitLabel}</button>
      </div>
    </form>
  );
}
