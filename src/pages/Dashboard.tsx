import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CircleCheck, Clock, FilePen, Plus, TriangleAlert } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Segmented from '@/components/Segmented';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currenciesByUse, monthlySeries, statusTotals, topClients } from '@/lib/charts';
import { effectiveStatus, money, totals } from '@/lib/invoice';
import type { Invoice } from '@/lib/types';
import { cap } from '@/components/StatusBadge';

const COLORS = { paid: '#16a34a', unpaid: '#3b82f6', sent: '#3b82f6', overdue: '#dc2626', draft: '#c4ccc9' };

function sumByCurrency(list: Invoice[], pick: (i: Invoice) => number): [string, number][] {
  const m: Record<string, number> = {};
  for (const inv of list) m[inv.currency] = (m[inv.currency] || 0) + pick(inv);
  return Object.entries(m).filter(([, v]) => v !== 0);
}

function Amounts({ entries, className }: { entries: [string, number][]; className?: string }) {
  if (!entries.length) return <div className="text-2xl font-semibold text-muted-foreground">—</div>;
  return (
    <div className="grid gap-0.5">
      {entries.map(([cur, v]) => <div key={cur} className={`text-xl font-semibold tabular-nums ${className ?? ''}`}>{money(v, cur)}</div>)}
    </div>
  );
}

function Stat({ label, icon, tone, children }: { label: string; icon: ReactNode; tone: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 py-4">
        <div className="grid gap-2">
          <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
          {children}
        </div>
        <span className={`rounded-lg p-2 ${tone}`}>{icon}</span>
      </CardContent>
    </Card>
  );
}

// A compact amount for chart axes: 1.2k, 3.4M.
const short = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(Math.round(v)));

export default function Dashboard() {
  const { state } = useStore();
  const tr = useTr();
  const lang = state.profile.uiLanguage;
  const invoices = state.invoices;

  const currencies = useMemo(() => currenciesByUse(invoices), [invoices]);
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked && currencies.includes(picked) ? picked : currencies[0];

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

  const monthData = series.map((s) => ({
    name: new Date(s.year, s.month, 1).toLocaleDateString(lang, { month: 'short' }),
    paid: s.paid,
    unpaid: s.unpaid,
  }));
  const parts = (['paid', 'sent', 'overdue', 'draft'] as const).map((k) => ({ key: k, name: tr(cap(k)), value: byStatus?.[k] ?? 0 }));
  const statusSum = parts.reduce((a, p) => a + p.value, 0);
  const maxTop = Math.max(...top.map((c) => c.total), 1);

  return (
    <div>
      <PageHeader
        title={tr('Dashboard')}
        description={state.profile.name ? tr('Welcome back, {name}.', { name: state.profile.name }) : tr('Welcome back.')}
      >
        {currencies.length > 1 && (
          <Segmented label={tr('Currency')} value={currency} onChange={setPicked} options={currencies.map((c) => ({ value: c, label: c }))} />
        )}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={tr('Outstanding')} tone="bg-blue-50 text-blue-600" icon={<Clock className="size-4" />}><Amounts entries={outstanding} /></Stat>
        <Stat label={tr('Overdue')} tone="bg-red-50 text-red-600" icon={<TriangleAlert className="size-4" />}><Amounts entries={overdue} className="text-red-600" /></Stat>
        <Stat label={tr('Paid')} tone="bg-emerald-50 text-emerald-600" icon={<CircleCheck className="size-4" />}><Amounts entries={paid} className="text-emerald-700" /></Stat>
        <Stat label={`${tr('Drafts')} · ${tr('Clients')}`} tone="bg-muted text-muted-foreground" icon={<FilePen className="size-4" />}>
          <div className="text-xl font-semibold tabular-nums">{drafts} · {activeClients}</div>
        </Stat>
      </div>

      {invoices.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <h3 className="text-lg font-semibold">{tr('No invoices yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Create your first invoice. It takes about a minute.')}</p>
            <Button asChild><Link to="/invoices/new"><Plus /> {tr('Create invoice')}</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>{tr('Invoiced per month')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
            <CardContent>
              {hasMonthly ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#e8edeb" />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="#7a8583" />
                      <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#7a8583" tickFormatter={short} width={44} />
                      <Tooltip
                        cursor={{ fill: '#f1f5f4' }}
                        formatter={(v, name) => [money(Number(v), currency), name === 'paid' ? tr('Paid') : tr('Unpaid')]}
                        contentStyle={{ borderRadius: 8, border: '1px solid #e1e7e5', fontSize: 12 }}
                      />
                      <Bar dataKey="paid" stackId="a" fill={COLORS.paid} radius={[0, 0, 0, 0]} maxBarSize={44} />
                      <Bar dataKey="unpaid" stackId="a" fill={COLORS.unpaid} radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>
              )}
              <div className="mt-2 flex gap-4 text-[13px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: COLORS.paid }} />{tr('Paid')}</span>
                <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: COLORS.unpaid }} />{tr('Unpaid')}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{tr('By status')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-6">
                <div className="relative size-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusSum ? parts : [{ key: 'draft', name: '', value: 1 }]} dataKey="value" innerRadius={50} outerRadius={70} paddingAngle={statusSum ? 2 : 0} stroke="none">
                        {(statusSum ? parts : [{ key: 'draft' as const }]).map((p) => <Cell key={p.key} fill={COLORS[p.key]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums">{short(statusSum)}</div>
                </div>
                <ul className="grid min-w-44 flex-1 gap-2.5 text-sm">
                  {parts.map((p) => (
                    <li key={p.key} className="flex items-center gap-2">
                      <i className="size-2.5 rounded-sm" style={{ background: COLORS[p.key] }} />
                      <span>{p.name}</span>
                      <b className="ml-auto font-medium tabular-nums">{money(p.value, currency)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{tr('Top clients')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
            <CardContent>
              {top.length ? (
                <ul className="grid gap-4">
                  {top.map((c) => (
                    <li key={c.name}>
                      <div className="mb-1.5 flex justify-between gap-3 text-sm">
                        <span className="truncate">{c.name}</span>
                        <b className="font-medium tabular-nums">{money(c.total, currency)}</b>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / maxTop) * 100}%` }} /></div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
