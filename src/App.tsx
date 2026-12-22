import { useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { ChartNoAxesCombined, FileText, LayoutDashboard, Plus, Receipt, Settings, Users, type LucideIcon } from 'lucide-react';
import Dashboard from '@/pages/Dashboard';
import Invoices from '@/pages/Invoices';
import InvoiceEditor from '@/pages/InvoiceEditor';
import Clients from '@/pages/Clients';
import Configuration from '@/pages/Configuration';
import Expenses from '@/pages/Expenses';
import Reports from '@/pages/Reports';
import Onboarding from '@/components/Onboarding';
import NotificationsBell from '@/components/NotificationsBell';
import { Button } from '@/components/ui/button';
import Logo from '@/components/Logo';
import { Toaster } from '@/components/ui/sonner';
import { logoColor } from '@/lib/logo-color';
import { DEFAULT_COLOR } from '@/lib/state';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { cn } from '@/lib/utils';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/invoices', label: 'Invoices', icon: FileText },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/configuration', label: 'Configuration', icon: Settings },
];

export default function App() {
  const { state, dispatch, mode } = useStore();
  const tr = useTr();
  const p = state.profile;
  // Once per logo: while the theme colour is still the original default, take the colour from the logo.
  useEffect(() => {
    if (!p.logo || p.invoiceColor !== DEFAULT_COLOR) return;
    const key = `tally:logo-color:${p.logo.length}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    logoColor(p.logo).then((color) => { if (color) dispatch({ type: 'profile/update', patch: { invoiceColor: color } }); });
  }, [p.logo, p.invoiceColor]);

  if (!p.onboarded) return <Onboarding />;
  const initials = (p.name || 'T').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <Logo size={28} />
          <span className="text-[17px] font-semibold tracking-tight text-foreground">Tally</span>
        </div>
        <div className="px-4 pb-4">
          <Button asChild className="w-full shadow-sm"><NavLink to="/invoices/new"><Plus /> {tr('New invoice')}</NavLink></Button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-3 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                  isActive && 'bg-sidebar-accent text-sidebar-accent-foreground'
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
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{initials}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">{p.name || tr('Your business')}</div>
              <div className="truncate text-xs text-sidebar-foreground/70">{[p.city, p.country].filter(Boolean).join(', ') || ' '}</div>
            </div>
          </div>
          {mode === 'browser' && <p className="mt-3 text-xs leading-snug text-sidebar-foreground/70">{tr('Your data stays in this browser only.')}</p>}
        </div>
      </aside>
      <main className="min-w-0">
        <div className="flex items-center justify-end gap-2 px-4 pt-3 md:px-8">
          <NotificationsBell />
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" title={p.name}>{initials}</span>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-4 md:px-8 md:pb-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/invoices/new" element={<InvoiceEditor key="new" />} />
            <Route path="/invoices/:id" element={<EditInvoiceRoute />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/reports" element={<Reports />} />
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
