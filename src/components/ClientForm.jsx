import { useState } from 'react';
import { uid, useStore } from '../lib/store.jsx';
import { useTr } from '../lib/ui.js';
import { currencyOptions } from '../lib/invoice.js';

export const emptyClient = () => ({
  id: uid(), name: '', contactName: '', email: '', phone: '', address: '', city: '', zip: '', country: '',
  vatId: '', hourlyRate: '', currency: '', notes: '', archived: false, createdAt: Date.now(),
});

export default function ClientForm({ initial, onSave, onCancel, submitLabel }) {
  const { state } = useStore();
  const tr = useTr();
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
      <label className="span-2">{tr('Company / client name *')}<input autoFocus required value={c.name} onChange={set('name')} placeholder="Acme d.o.o." /></label>
      <label>{tr('Contact person')}<input value={c.contactName} onChange={set('contactName')} /></label>
      <label>{tr('Email')}<input type="email" value={c.email} onChange={set('email')} /></label>
      <label>{tr('Phone')}<input value={c.phone} onChange={set('phone')} /></label>
      <label>{tr('VAT ID')}<input value={c.vatId} onChange={set('vatId')} /></label>
      <label className="span-2">{tr('Street address')}<input value={c.address} onChange={set('address')} /></label>
      <label>{tr('City')}<input value={c.city} onChange={set('city')} /></label>
      <label>{tr('Postal code')}<input value={c.zip} onChange={set('zip')} /></label>
      <label>{tr('Country')}<input value={c.country} onChange={set('country')} /></label>
      <label>{tr('Hourly rate')}
        <input type="number" min="0" step="any" value={c.hourlyRate ?? ''} onChange={set('hourlyRate')} placeholder="0.00" />
      </label>
      <label>{tr('Currency')}
        <select value={c.currency} onChange={set('currency')}>
          {currencyOptions(c.currency).map((cur) => <option key={cur.code} value={cur.code}>{cur.code} · {cur.name}</option>)}
        </select>
      </label>
      <label className="span-2">{tr('Notes')}<textarea rows={2} value={c.notes} onChange={set('notes')} /></label>
      <div className="span-2 form-actions">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>{tr('Cancel')}</button>}
        <button type="submit" className="btn primary">{submitLabel || tr('Save client')}</button>
      </div>
    </form>
  );
}
