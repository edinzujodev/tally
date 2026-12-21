import { NavLink, Route, Routes, Navigate, useParams } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import InvoiceEditor from './pages/InvoiceEditor.jsx';
import TimeTracking from './pages/TimeTracking.jsx';
import Configuration from './pages/Configuration.jsx';
import Clients from './pages/Clients.jsx';
import { STORAGE_MODE, useStore } from './lib/store.jsx';
import { Icon } from './components/Icon.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/invoices/new', label: 'Add invoice', icon: 'file' },
  { to: '/time', label: 'Track my time', icon: 'clock' },
  { to: '/clients', label: 'Clients', icon: 'users' },
  { to: '/configuration', label: 'Configuration', icon: 'edit' },
];

export default function App() {
  const { state } = useStore();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <img src="/logo.png" alt="" width="30" height="30" />
          </span>
          <span className="brand-name">Tally</span>
        </div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
              {n.to === '/time' && state.runningTimer && <span className="live-dot" title="Timer running" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="biz-name">{state.profile.name || 'Your business'}</div>
          <div className="muted small">{[state.profile.city, state.profile.country].filter(Boolean).join(', ')}</div>
          {STORAGE_MODE === 'browser' && <div className="demo-note">Demo: your data stays in this browser only.</div>}
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/invoices/new" element={<InvoiceEditor key="new" />} />
          <Route path="/invoices/:id" element={<EditInvoiceRoute />} />
          <Route path="/time" element={<TimeTracking />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/configuration" element={<Configuration />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function EditInvoiceRoute() {
  const { id } = useParams();
  return <InvoiceEditor key={id} />;
}
