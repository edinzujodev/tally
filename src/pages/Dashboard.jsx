import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { Icon } from '../components/Icon.jsx';
import { dueDateFor, effectiveStatus, formatDate, money, totals } from '../lib/invoice.js';
import { fmtDuration } from './TimeTracking.jsx';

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
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');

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
  const unbilled = state.timeEntries.filter((e) => !e.invoiceId).reduce((s, e) => s + e.seconds, 0);

  const visible = rows.filter(
    (r) =>
      (filter === 'all' || r.status === filter) &&
      `${r.inv.number} ${r.inv.client?.name || ''}`.toLowerCase().includes(q.toLowerCase())
  );

  const counts = rows.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Welcome back{state.profile.name ? `, ${state.profile.name}` : ''}.</p>
        </div>
        <Link to="/invoices/new" className="btn primary"><Icon name="plus" /> New invoice</Link>
      </header>

      <div className="stats">
        <div className="stat card"><div className="stat-label">Outstanding</div><Amounts entries={outstanding} /></div>
        <div className="stat card warn"><div className="stat-label">Overdue</div><Amounts entries={overdue} /></div>
        <div className="stat card good"><div className="stat-label">Paid</div><Amounts entries={paid} /></div>
        <div className="stat card">
          <div className="stat-label">Drafts · Clients</div>
          <div className="stat-value">{drafts} · {state.clients.length}</div>
        </div>
        <Link to="/time" className="stat card link">
          <div className="stat-label">Unbilled time {state.runningTimer && <span className="live-dot" />}</div>
          <div className="stat-value">{fmtDuration(unbilled)}</div>
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            {['all', 'draft', 'sent', 'overdue', 'paid'].map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
                {f[0].toUpperCase() + f.slice(1)} {f === 'all' ? rows.length : counts[f] || 0}
              </button>
            ))}
          </div>
          <span className="grow" />
          <input className="search" placeholder="Search invoices…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {rows.length === 0 ? (
          <div className="empty">
            <h3>No invoices yet</h3>
            <p className="muted">Create your first invoice. It takes about a minute.</p>
            <Link to="/invoices/new" className="btn primary"><Icon name="plus" /> Create invoice</Link>
          </div>
        ) : (
          <table className="table clickable">
            <thead>
              <tr><th>Number</th><th>Client</th><th>Date</th><th>Due</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th><th /></tr>
            </thead>
            <tbody>
              {visible.map(({ inv, status, T }) => (
                <tr key={inv.id} onClick={() => navigate(`/invoices/${inv.id}`)}>
                  <td className="strong">{inv.number}</td>
                  <td>{inv.client?.name || <span className="muted">No client</span>}</td>
                  <td>{formatDate(inv.date)}</td>
                  <td>{formatDate(dueDateFor(inv))}</td>
                  <td><span className={`pill status-${status}`}>{status}</span></td>
                  <td className="num">{money(T.total, inv.currency)}</td>
                  <td className="num">{money(T.balance, inv.currency)}</td>
                  <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                    {inv.status !== 'paid' && (
                      <button className="btn small ghost" onClick={() =>
                        inv.status === 'draft'
                          ? dispatch({ type: 'invoice/status', id: inv.id, status: 'sent' })
                          : dispatch({ type: 'invoice/save', invoice: { ...inv, status: 'paid', amountPaid: T.total } })
                      }>
                        Mark {inv.status === 'draft' ? 'sent' : 'paid'}
                      </button>
                    )}
                    <button className="btn-icon danger" title="Delete" onClick={() => confirm(`Delete ${inv.number}?`) && dispatch({ type: 'invoice/delete', id: inv.id })}>
                      <Icon name="trash" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={8} className="muted center">No invoices match.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
