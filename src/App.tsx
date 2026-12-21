import { NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { FileText, LayoutDashboard, Settings, Users, type LucideIcon } from 'lucide-react';
import Dashboard from '@/pages/Dashboard';
import Invoices from '@/pages/Invoices';
import InvoiceEditor from '@/pages/InvoiceEditor';
import Clients from '@/pages/Clients';
import Configuration from '@/pages/Configuration';
import Logo from '@/components/Logo';
import { Toaster } from '@/components/ui/sonner';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { cn } from '@/lib/utils';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/invoices', label: 'Invoices', icon: FileText },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/configuration', label: 'Configuration', icon: Settings },
];

export default function App() {
  const { state, mode } = useStore();
  const tr = useTr();
  const p = state.profile;
  const initials = (p.name || 'T').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <Logo size={28} />
          <span className="text-[17px] font-semibold tracking-tight text-white">Tally</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-sidebar-accent hover:text-white',
                  isActive && 'bg-sidebar-accent text-white'
                )
              }
            >
              <Icon className="size-[18px]" />
              {tr(label)}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border p-4 md:block">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold text-white">{initials}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{p.name || tr('Your business')}</div>
              <div className="truncate text-xs text-sidebar-foreground/70">{[p.city, p.country].filter(Boolean).join(', ') || ' '}</div>
            </div>
          </div>
          {mode === 'browser' && <p className="mt-3 text-xs leading-snug text-sidebar-foreground/70">{tr('Your data stays in this browser only.')}</p>}
        </div>
      </aside>
      <main className="min-w-0">
        <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/invoices/new" element={<InvoiceEditor key="new" />} />
            <Route path="/invoices/:id" element={<EditInvoiceRoute />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/configuration" element={<Configuration />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
      <Toaster />
    </div>
  );
}

function EditInvoiceRoute() {
  const { id } = useParams();
  return <InvoiceEditor key={id} />;
}
