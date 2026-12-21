import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { nextInvoiceNumber, useStore } from '../lib/store.jsx';
import { useTr } from '../lib/ui.js';
import { Icon } from '../components/Icon.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { addMonthsISO, dueDateFor, effectiveStatus, formatDate, money, totals } from '../lib/invoice.js';
import { createNextInvoice } from '../lib/repeat.js';

const cap = (word) => word[0].toUpperCase() + word.slice(1);

function sumByCurrency(list, pick) {
  const m = {};
  for (const inv of list) m[inv.currency] = (m[inv.currency] || 0) + pick(inv);
  return Object.entries(m).filter(([, v]) => v !== 0);
}

function Amounts({ entries }) {
  if (!entries.length) return <div className="stat-value">—</div>;
  return entries.map(([cur, v]) => <div key={cur} className="stat-value">{money(v, cur)}</div>);
}

export default function Dashboard() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [deleting, setDeleting] = useState(null);

  const rows = useMemo(
    () =>
      state.invoices
        .map((inv) => ({ inv, status: effectiveStatus(inv), T: totals(inv) }))
        .sort((a, b) => (b.inv.date || '').localeCompare(a.inv.date || '') || b.inv.createdAt - a.inv.createdAt),
    [state.invoices]
  );

  const outstanding = sumByCurrency(rows.filter((r) => r.status === 'sent' || r.status === 'overdue').map((r) => r.inv), (i) => totals(i).balance);
  const overdue = sumByCurrency(rows.filter((r) => r.status === 'overdue').map((r) => r.inv), (i) => totals(i).balance);
  const paid = sumByCurrency(rows.filter((r) => r.status === 'paid').map((r) => r.inv), (i) => totals(i).total);
  const drafts = rows.filter((r) => r.status === 'draft').length;
  const activeClients = state.clients.filter((c) => !c.archived).length;

  const visible = rows.filter(
    (r) =>
      (filter === 'all' || r.status === filter) &&
      `${r.inv.number} ${r.inv.client?.name || ''}`.toLowerCase().includes(q.toLowerCase())
  );

  const counts = rows.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});

  // Builds next month's draft from a monthly invoice and opens it.
  const repeatInvoice = (inv) => {
    const number = nextInvoiceNumber(state, addMonthsISO(inv.date, 1));
    const { next, source } = createNextInvoice(inv, number);
    dispatch({ type: 'invoice/save', invoice: source });
    dispatch({ type: 'invoice/save', invoice: next });
    navigate(`/invoices/${next.id}`, { state: { toast: tr('Next month\'s invoice created as a draft') } });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{tr('Dashboard')}</h1>
          <p className="muted">{state.profile.name ? tr('Welcome back, {name}.', { name: state.profile.name }) : tr('Welcome back.')}</p>
        </div>
        <Link to="/invoices/new" className="btn primary"><Icon name="plus" /> {tr('New invoice')}</Link>
      </header>

      <div className="stats">
        <div className="stat card"><div className="stat-label">{tr('Outstanding')}</div><Amounts entries={outstanding} /></div>
        <div className="stat card warn"><div className="stat-label">{tr('Overdue')}</div><Amounts entries={overdue} /></div>
        <div className="stat card good"><div className="stat-label">{tr('Paid')}</div><Amounts entries={paid} /></div>
        <div className="stat card">
          <div className="stat-label">{tr('Drafts')} · {tr('Clients')}</div>
          <div className="stat-value">{drafts} · {activeClients}</div>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            {['all', 'draft', 'sent', 'overdue', 'paid'].map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
                {tr(cap(f))} {f === 'all' ? rows.length : counts[f] || 0}
              </button>
            ))}
          </div>
          <span className="grow" />
          <input className="search" placeholder={tr('Search invoices…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {rows.length === 0 ? (
          <div className="empty">
            <h3>{tr('No invoices yet')}</h3>
            <p className="muted">{tr('Create your first invoice. It takes about a minute.')}</p>
            <Link to="/invoices/new" className="btn primary"><Icon name="plus" /> {tr('Create invoice')}</Link>
          </div>
        ) : (
          <table className="table clickable">
            <thead>
              <tr>
                <th>{tr('Number')}</th><th>{tr('Client')}</th><th>{tr('Date')}</th><th>{tr('Due')}</th><th>{tr('Status')}</th>
                <th className="num">{tr('Total')}</th><th className="num">{tr('Balance')}</th><th />
              </tr>
            </thead>
            <tbody>
              {visible.map(({ inv, status, T }) => (
                <tr key={inv.id} onClick={() => navigate(`/invoices/${inv.id}`)}>
                  <td className="strong">
                    {inv.number}
                    {inv.repeat === 'monthly' && <span className="repeat-mark" title={tr('Repeats monthly')}><Icon name="repeat" size={13} /></span>}
                  </td>
                  <td>{inv.client?.name || <span className="muted">{tr('No client')}</span>}</td>
                  <td>{formatDate(inv.date)}</td>
                  <td>{formatDate(dueDateFor(inv))}</td>
                  <td><span className={`pill status-${status}`}>{tr(cap(status))}</span></td>
                  <td className="num">{money(T.total, inv.currency)}</td>
                  <td className="num">{money(T.balance, inv.currency)}</td>
                  <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                    {inv.repeat === 'monthly' && !inv.nextCreated && inv.status !== 'draft' && (
                      <button className="btn small ghost" onClick={() => repeatInvoice(inv)}>
                        <Icon name="repeat" size={14} /> {tr('Create next month')}
                      </button>
                    )}
                    {inv.status !== 'paid' && (
                      <button className="btn small ghost" onClick={() =>
                        inv.status === 'draft'
                          ? dispatch({ type: 'invoice/status', id: inv.id, status: 'sent' })
                          : dispatch({ type: 'invoice/save', invoice: { ...inv, status: 'paid', amountPaid: T.total } })
                      }>
                        {inv.status === 'draft' ? tr('Mark sent') : tr('Mark paid')}
                      </button>
                    )}
                    <button className="btn-icon danger" title={tr('Delete')} onClick={() => setDeleting(inv)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={8} className="muted center">{tr('No invoices match.')}</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      {deleting && (
        <ConfirmModal title={tr('Delete {number}?', { number: deleting.number })} message={tr('This cannot be undone.')}
          onCancel={() => setDeleting(null)}
          onConfirm={() => { dispatch({ type: 'invoice/delete', id: deleting.id }); setDeleting(null); }} />
      )}
    </div>
  );
}
