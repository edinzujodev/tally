import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { useTr } from '../lib/ui.js';
import { Icon } from '../components/Icon.jsx';
import { currenciesByUse, monthlySeries, statusTotals, topClients } from '../lib/charts.js';
import { effectiveStatus, money, totals } from '../lib/invoice.js';

const COLORS = { paid: '#16a34a', unpaid: '#3b82f6', sent: '#3b82f6', overdue: '#dc2626', draft: '#c4ccc9' };

function sumByCurrency(list, pick) {
  const m = {};
  for (const inv of list) m[inv.currency] = (m[inv.currency] || 0) + pick(inv);
  return Object.entries(m).filter(([, v]) => v !== 0);
}

function Amounts({ entries }) {
  if (!entries.length) return <div className="stat-value">—</div>;
  return entries.map(([cur, v]) => <div key={cur} className="stat-value">{money(v, cur)}</div>);
}

// A compact amount for chart labels: 1.2k, 3.4M.
const short = (v) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(Math.round(v)));

function Legend({ items }) {
  return (
    <div className="legend">
      {items.map(([color, label]) => <span key={label}><i style={{ background: color }} />{label}</span>)}
    </div>
  );
}

function MonthlyChart({ series, lang, tr }) {
  const max = Math.max(...series.map((s) => s.paid + s.unpaid), 1);
  const W = 360, H = 170, base = 140, barW = 34, gap = (W - series.length * barW) / (series.length + 1);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={tr('Invoiced per month')}>
        <line x1="0" x2={W} y1={base} y2={base} stroke="#e3e8e6" />
        {series.map((s, i) => {
          const x = gap + i * (barW + gap);
          const hp = (s.paid / max) * 110, hu = (s.unpaid / max) * 110;
          const label = new Date(s.year, s.month, 1).toLocaleDateString(lang, { month: 'short' });
          return (
            <g key={s.key}>
              <rect x={x} y={base - hp} width={barW} height={hp} fill={COLORS.paid} rx="2" />
              <rect x={x} y={base - hp - hu} width={barW} height={hu} fill={COLORS.unpaid} rx="2" />
              {s.paid + s.unpaid > 0 && <text x={x + barW / 2} y={base - hp - hu - 5} textAnchor="middle" className="chart-num">{short(s.paid + s.unpaid)}</text>}
              <text x={x + barW / 2} y={base + 16} textAnchor="middle" className="chart-label">{label}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[[COLORS.paid, tr('Paid')], [COLORS.unpaid, tr('Unpaid')]]} />
    </>
  );
}

function StatusChart({ totalsByStatus, currency, tr }) {
  const parts = ['paid', 'sent', 'overdue', 'draft'].map((k) => ({ key: k, value: totalsByStatus[k] }));
  const sum = parts.reduce((a, p) => a + p.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={tr('By status')}>
        <g transform="rotate(-90 70 70)">
          {parts.filter((p) => p.value > 0).map((p) => {
            const len = (p.value / sum) * C;
            const el = <circle key={p.key} cx="70" cy="70" r={R} fill="none" stroke={COLORS[p.key]} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />;
            offset += len;
            return el;
          })}
        </g>
        <text x="70" y="75" textAnchor="middle" className="donut-total">{short(sum)}</text>
      </svg>
      <ul className="legend-list">
        {parts.map((p) => (
          <li key={p.key}><i style={{ background: COLORS[p.key] }} /><span>{tr(p.key[0].toUpperCase() + p.key.slice(1))}</span><b>{money(p.value, currency)}</b></li>
        ))}
      </ul>
    </div>
  );
}

function TopClients({ clients, currency }) {
  const max = Math.max(...clients.map((c) => c.total), 1);
  return (
    <ul className="hbars">
      {clients.map((c) => (
        <li key={c.name}>
          <div className="hbar-head"><span>{c.name}</span><b>{money(c.total, currency)}</b></div>
          <div className="hbar"><div style={{ width: `${(c.total / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { state } = useStore();
  const tr = useTr();
  const lang = state.profile.uiLanguage;
  const invoices = state.invoices;

  const currencies = useMemo(() => currenciesByUse(invoices), [invoices]);
  const [picked, setPicked] = useState(null);
  const currency = currencies.includes(picked) ? picked : currencies[0];

  const rows = invoices.map((inv) => ({ inv, status: effectiveStatus(inv) }));
  const outstanding = sumByCurrency(rows.filter((r) => r.status === 'sent' || r.status === 'overdue').map((r) => r.inv), (i) => totals(i).balance);
  const overdue = sumByCurrency(rows.filter((r) => r.status === 'overdue').map((r) => r.inv), (i) => totals(i).balance);
  const paid = sumByCurrency(rows.filter((r) => r.status === 'paid').map((r) => r.inv), (i) => totals(i).total);
  const drafts = rows.filter((r) => r.status === 'draft').length;
  const activeClients = state.clients.filter((c) => !c.archived).length;

  const series = useMemo(() => (currency ? monthlySeries(invoices, currency) : []), [invoices, currency]);
  const byStatus = useMemo(() => (currency ? statusTotals(invoices, currency) : null), [invoices, currency]);
  const top = useMemo(() => (currency ? topClients(invoices, currency) : []), [invoices, currency]);
  const hasMonthly = series.some((s) => s.paid + s.unpaid > 0);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{tr('Dashboard')}</h1>
          <p className="muted">{state.profile.name ? tr('Welcome back, {name}.', { name: state.profile.name }) : tr('Welcome back.')}</p>
        </div>
        {currencies.length > 1 && (
          <div className="seg" role="group" aria-label={tr('Currency')}>
            {currencies.map((c) => (
              <button key={c} className={c === currency ? 'active' : ''} onClick={() => setPicked(c)}>{c}</button>
            ))}
          </div>
        )}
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

      {invoices.length === 0 ? (
        <div className="card empty">
          <h3>{tr('No invoices yet')}</h3>
          <p className="muted">{tr('Create your first invoice. It takes about a minute.')}</p>
          <Link to="/invoices/new" className="btn primary"><Icon name="plus" /> {tr('Create invoice')}</Link>
        </div>
      ) : (
        <div className="charts">
          <section className="card chart-card chart-wide">
            <h3>{tr('Invoiced per month')} <span className="muted">· {currency}</span></h3>
            {hasMonthly ? <MonthlyChart series={series} lang={lang} tr={tr} /> : <p className="muted">{tr('Nothing to show yet')}</p>}
          </section>
          <section className="card chart-card">
            <h3>{tr('By status')} <span className="muted">· {currency}</span></h3>
            <StatusChart totalsByStatus={byStatus} currency={currency} tr={tr} />
          </section>
          <section className="card chart-card">
            <h3>{tr('Top clients')} <span className="muted">· {currency}</span></h3>
            {top.length ? <TopClients clients={top} currency={currency} /> : <p className="muted">{tr('Nothing to show yet')}</p>}
          </section>
        </div>
      )}
    </div>
  );
}
