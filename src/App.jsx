import { NavLink, Route, Routes, Navigate, useParams } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import Invoices from './pages/Invoices.jsx';
import InvoiceEditor from './pages/InvoiceEditor.jsx';
import Clients from './pages/Clients.jsx';
import Configuration from './pages/Configuration.jsx';
import { useStore } from './lib/store.jsx';
import { useTr } from './lib/ui.js';
import { Icon } from './components/Icon.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/invoices', label: 'Invoices', icon: 'file' },
  { to: '/clients', label: 'Clients', icon: 'users' },
  { to: '/configuration', label: 'Configuration', icon: 'edit' },
];

export default function App() {
  const { state, mode } = useStore();
  const tr = useTr();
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
              <span>{tr(n.label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="biz-name">{state.profile.name || tr('Your business')}</div>
          <div className="muted small">{[state.profile.city, state.profile.country].filter(Boolean).join(', ')}</div>
          {mode === 'browser' && <div className="demo-note">{tr('Your data stays in this browser only.')}</div>}
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/new" element={<InvoiceEditor key="new" />} />
          <Route path="/invoices/:id" element={<EditInvoiceRoute />} />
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
