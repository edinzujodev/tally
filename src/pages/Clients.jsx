import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import ClientForm from '../components/ClientForm.jsx';
import Modal from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import { money, totals } from '../lib/invoice.js';

export default function Clients() {
  const { state, dispatch } = useStore();
  const [editing, setEditing] = useState(null); // client object or 'new'
  const [q, setQ] = useState('');

  const stats = useMemo(() => {
    const m = {};
    for (const inv of state.invoices) {
      if (!inv.clientId) continue;
      const t = totals(inv);
      m[inv.clientId] ||= { count: 0, outstanding: {}, };
      m[inv.clientId].count++;
      if (inv.status !== 'paid' && inv.status !== 'draft' && t.balance > 0) {
        m[inv.clientId].outstanding[inv.currency] = (m[inv.clientId].outstanding[inv.currency] || 0) + t.balance;
      }
    }
    return m;
  }, [state.invoices]);

  const list = state.clients.filter((c) =>
    [c.name, c.email, c.city, c.country].join(' ').toLowerCase().includes(q.toLowerCase())
  );

  const save = (client) => {
    dispatch({ type: 'client/save', client });
    setEditing(null);
  };

  const remove = (c) => {
    const n = stats[c.id]?.count || 0;
    const msg = n
      ? `Delete ${c.name}? ${n} invoice(s) keep a copy of the client details.`
      : `Delete ${c.name}?`;
    if (confirm(msg)) dispatch({ type: 'client/delete', id: c.id });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Clients</h1>
          <p className="muted">{state.clients.length} client{state.clients.length === 1 ? '' : 's'}</p>
        </div>
        <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" /> Add client</button>
      </header>

      {state.clients.length === 0 ? (
        <div className="empty card">
          <h3>No clients yet</h3>
          <p className="muted">Add the people and companies you bill. You can also create a client right from the invoice editor.</p>
          <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" /> Add your first client</button>
        </div>
      ) : (
        <div className="card">
          <div className="toolbar">
            <input className="search" placeholder="Search clients…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <table className="table clickable">
            <thead>
              <tr><th>Client</th><th>Contact</th><th>Location</th><th className="num">Hourly rate</th><th className="num">Invoices</th><th className="num">Outstanding</th><th /></tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const s = stats[c.id];
                const out = s ? Object.entries(s.outstanding) : [];
                return (
                  <tr key={c.id} onClick={() => setEditing(c)}>
                    <td>
                      <div className="strong">{c.name}</div>
                      {c.vatId && <div className="muted small">VAT {c.vatId}</div>}
                    </td>
                    <td>
                      <div>{c.contactName}</div>
                      <div className="muted small">{c.email}</div>
                    </td>
                    <td>{[c.city, c.country].filter(Boolean).join(', ')}</td>
                    <td className="num">{Number(c.hourlyRate) ? money(c.hourlyRate, c.currency || state.profile.defaultCurrency) : <span className="muted">—</span>}</td>
                    <td className="num">{s?.count || 0}</td>
                    <td className="num">{out.length ? out.map(([cur, v]) => <div key={cur}>{money(v, cur)}</div>) : <span className="muted">—</span>}</td>
                    <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                      <Link className="btn small ghost" to={`/invoices/new?client=${c.id}`}>New invoice</Link>
                      <button className="btn-icon" title="Edit" onClick={() => setEditing(c)}><Icon name="edit" /></button>
                      <button className="btn-icon danger" title="Delete" onClick={() => remove(c)}><Icon name="trash" /></button>
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && <tr><td colSpan={7} className="muted center">No clients match “{q}”.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add client' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <ClientForm initial={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}
