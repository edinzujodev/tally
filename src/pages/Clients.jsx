import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { useTr } from '../lib/ui.js';
import ClientForm from '../components/ClientForm.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import Modal from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import { money, totals } from '../lib/invoice.js';

export default function Clients() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const [editing, setEditing] = useState(null); // client object or 'new'
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const stats = useMemo(() => {
    const m = {};
    for (const inv of state.invoices) {
      if (!inv.clientId) continue;
      const t = totals(inv);
      m[inv.clientId] ||= { count: 0, outstanding: {} };
      m[inv.clientId].count++;
      if (inv.status !== 'paid' && inv.status !== 'draft' && t.balance > 0) {
        m[inv.clientId].outstanding[inv.currency] = (m[inv.clientId].outstanding[inv.currency] || 0) + t.balance;
      }
    }
    return m;
  }, [state.invoices]);

  const archivedCount = state.clients.filter((c) => c.archived).length;
  const list = state.clients.filter(
    (c) =>
      (showArchived || !c.archived) &&
      [c.name, c.email, c.city, c.country].join(' ').toLowerCase().includes(q.toLowerCase())
  );

  const save = (client) => {
    dispatch({ type: 'client/save', client });
    setEditing(null);
  };

  const [deleting, setDeleting] = useState(null);
  const remove = (c) => setDeleting(c);

  const active = state.clients.length - archivedCount;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{tr('Clients')}</h1>
          <p className="muted">
            {active === 1 ? tr('{n} client', { n: active }) : tr('{n} clients', { n: active })}
            {archivedCount > 0 && ` · ${tr('{n} archived', { n: archivedCount })}`}
          </p>
        </div>
        <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" /> {tr('Add client')}</button>
      </header>

      {state.clients.length === 0 ? (
        <div className="empty card">
          <h3>{tr('No clients yet')}</h3>
          <p className="muted">{tr('Add the people and companies you bill. You can also create a client right from the invoice editor.')}</p>
          <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" /> {tr('Add your first client')}</button>
        </div>
      ) : (
        <div className="card">
          <div className="toolbar">
            <input className="search" placeholder={tr('Search clients…')} value={q} onChange={(e) => setQ(e.target.value)} />
            {archivedCount > 0 && (
              <label className="check">
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> {tr('Show archived')}
              </label>
            )}
          </div>
          <table className="table clickable">
            <thead>
              <tr>
                <th>{tr('Client')}</th><th>{tr('Contact')}</th><th>{tr('Location')}</th><th className="num">{tr('Hourly rate')}</th>
                <th className="num">{tr('Invoices')}</th><th className="num">{tr('Outstanding')}</th><th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const s = stats[c.id];
                const out = s ? Object.entries(s.outstanding) : [];
                return (
                  <tr key={c.id} className={c.archived ? 'archived' : ''} onClick={() => setEditing(c)}>
                    <td>
                      <div className="strong">{c.name} {c.archived && <span className="pill status-draft">{tr('Archived')}</span>}</div>
                      {c.vatId && <div className="muted small">{tr('VAT {id}', { id: c.vatId })}</div>}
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
                      {!c.archived && <Link className="btn small ghost" to={`/invoices/new?client=${c.id}`}>{tr('New invoice')}</Link>}
                      <button className="btn-icon" title={c.archived ? tr('Restore') : tr('Archive')} onClick={() => dispatch({ type: 'client/archive', id: c.id, archived: !c.archived })}>
                        <Icon name="archive" />
                      </button>
                      <button className="btn-icon" title={tr('Edit')} onClick={() => setEditing(c)}><Icon name="edit" /></button>
                      <button className="btn-icon danger" title={tr('Delete')} onClick={() => remove(c)}><Icon name="trash" /></button>
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && <tr><td colSpan={7} className="muted center">{tr('No clients match “{q}”.', { q })}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? tr('Add client') : tr('Edit {name}', { name: editing.name })} onClose={() => setEditing(null)}>
          <ClientForm initial={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {deleting && (
        <ConfirmModal title={tr('Delete {name}?', { name: deleting.name })}
          message={(stats[deleting.id]?.count || 0)
            ? tr('{n} invoice(s) keep a copy of the client details.', { n: stats[deleting.id].count })
            : tr('This cannot be undone.')}
          onCancel={() => setDeleting(null)}
          onConfirm={() => { dispatch({ type: 'client/delete', id: deleting.id }); setDeleting(null); }} />
      )}
    </div>
  );
}
