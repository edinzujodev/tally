import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CircleCheck, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Segmented from '@/components/Segmented';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currenciesByUse, monthlySeries, paidOf, statusTotals, topClients } from '@/lib/charts';
import { currenciesInUse, profitAndLoss } from '@/lib/expenses';
import { dueDateFor, effectiveStatus, money, todayISO, totals } from '@/lib/invoice';
import { cap } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';

const COLORS = { paid: '#5b4fe0', unpaid: '#f5a524', sent: '#f5a524', overdue: '#dc2626', draft: '#cfd2e3', expenses: '#1f2937' };
const MONTHS = 6;

// A compact amount for chart axes: 1.2k, 3.4M.
const short = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(Math.round(v)));

const dayNumber = (iso: string) => Math.round(new Date(iso + 'T00:00:00').getTime() / 86400000);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

function Kpi({ label, value, hint, icon, tone }: { label: string; value: string; hint: string; icon: ReactNode; tone: string }) {
  return (
    <Card>
      <CardContent className="grid gap-3 py-5">
        <span className={cn('flex size-9 items-center justify-center rounded-xl', tone)}>{icon}</span>
        <div>
          <div className="text-[13px] font-medium text-muted-foreground">{label}</div>
          <div className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
          <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { state } = useStore();
  const tr = useTr();
  const lang = state.profile.uiLanguage;
  const { invoices, expenses } = state;
  const live = useMemo(() => invoices.filter((i) => !i.archived), [invoices]);

  const currencies = useMemo(() => {
    const used = currenciesInUse(live, expenses);
    const byInvoices = currenciesByUse(live);
    return used.length ? [...byInvoices, ...used.filter((c) => !byInvoices.includes(c))] : [];
  }, [live, expenses]);
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked && currencies.includes(picked) ? picked : currencies[0];

  const today = todayISO();
  const now = new Date();
  // The last six calendar months, this one included.
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const range = { from: iso(new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1), 1)), to: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };

  const pl = useMemo(() => (currency ? profitAndLoss(live, expenses, currency, range) : null), [live, expenses, currency, range.from]);
  const series = useMemo(() => (currency ? monthlySeries(live, currency, now, MONTHS) : []), [live, currency]);
  const byStatus = useMemo(() => (currency ? statusTotals(live, currency) : null), [live, currency]);
  const top = useMemo(() => (currency ? topClients(live, currency) : []), [live, currency]);

  const mine = live.filter((i) => i.currency === currency);
  const rows = mine.map((inv) => ({ inv, status: effectiveStatus(inv) }));
  const unpaid = rows.filter((r) => r.status === 'sent' || r.status === 'overdue');
  const toCollect = unpaid.reduce((a, r) => a + totals(r.inv).balance, 0);
  const overdueCount = rows.filter((r) => r.status === 'overdue').length;

  const year = String(now.getFullYear());
  const thisYear = rows.filter((r) => r.status !== 'draft' && r.inv.date.startsWith(year));
  const yearTotal = thisYear.reduce((a, r) => a + totals(r.inv).total, 0);
  const yearPaid = thisYear.reduce((a, r) => a + paidOf(r.inv), 0);
  const collected = yearTotal ? Math.round((yearPaid / yearTotal) * 100) : 0;

  const chart = series.map((s) => {
    const spent = pl?.months.find((m) => m.key === s.key)?.expenses ?? 0;
    return { name: new Date(s.year, s.month, 1).toLocaleDateString(lang, { month: 'short' }), paid: s.paid, unpaid: s.unpaid, expenses: spent };
  });
  const hasChart = chart.some((c) => c.paid + c.unpaid + c.expenses > 0);

  // Overdue first, then what falls due in the next two weeks. Every currency, since nothing is added up.
  const attention = live
    .map((inv) => ({ inv, status: effectiveStatus(inv), days: dayNumber(dueDateFor(inv)) - dayNumber(today) }))
    .filter((r) => (r.status === 'overdue' || r.status === 'sent') && r.days <= 14)
    .sort((a, b) => a.days - b.days)
    .slice(0, 5);

  const parts = (['paid', 'sent', 'overdue', 'draft'] as const).map((k) => ({ key: k, name: tr(cap(k)), value: byStatus?.[k] ?? 0 }));
  const statusSum = parts.reduce((a, p) => a + p.value, 0);
  const maxTop = Math.max(...top.map((c) => c.total), 1);
  const topSum = top.reduce((a, c) => a + c.total, 0) || 1;

  const dueLabel = (days: number) => (days < 0 ? tr('{n}d overdue', { n: -days }) : days === 0 ? tr('Due today') : tr('Due in {n}d', { n: days }));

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

      {!currency ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <h3 className="text-lg font-semibold">{tr('No invoices yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Create your first invoice. It takes about a minute.')}</p>
            <Button asChild><Link to="/invoices/new"><Plus /> {tr('Create invoice')}</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
            <div
              className="flex flex-col justify-between gap-6 rounded-xl p-6 text-white shadow-sm"
              style={{ background: 'linear-gradient(135deg, #4a3fd1 0%, #6d5ff0 55%, #8f83f7 100%)' }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-white/80"><Wallet className="size-4" /> {tr('To collect')}</div>
                <div className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{money(toCollect, currency)}</div>
                <div className="mt-1 text-sm text-white/75">{tr('{n} unpaid · {m} overdue', { n: unpaid.length, m: overdueCount })}</div>
              </div>
              <div>
                <div className="h-2 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-white" style={{ width: `${collected}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-white/80">
                  <span>{tr('Collected this year')}: {money(yearPaid, currency)}</span>
                  <span>{collected}%</span>
                </div>
              </div>
            </div>
            <Kpi label={tr('Income')} hint={tr('Last 6 months')} value={money(pl?.income ?? 0, currency)} tone="bg-emerald-50 text-emerald-600" icon={<TrendingUp className="size-[18px]" />} />
            <Kpi label={tr('Expenses')} hint={tr('Last 6 months')} value={money(pl?.spent ?? 0, currency)} tone="bg-slate-100 text-slate-600" icon={<TrendingDown className="size-[18px]" />} />
            <Kpi label={tr('Net income')} hint={tr('Last 6 months')} value={money(pl?.net ?? 0, currency)} tone="bg-accent text-accent-foreground" icon={<CircleCheck className="size-[18px]" />} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <Card>
              <CardHeader><CardTitle>{tr('Invoiced and spent')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
              <CardContent>
                {hasChart ? (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="#eceef5" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="#8a90a6" />
                        <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#8a90a6" tickFormatter={short} width={44} />
                        <Tooltip
                          cursor={{ fill: '#f3f4fa' }}
                          formatter={(v, name) => [money(Number(v), currency), name === 'paid' ? tr('Paid') : name === 'unpaid' ? tr('Unpaid') : tr('Expenses')]}
                          contentStyle={{ borderRadius: 10, border: '1px solid #e4e6f0', fontSize: 12 }}
                        />
                        <Bar dataKey="paid" stackId="a" fill={COLORS.paid} maxBarSize={40} />
                        <Bar dataKey="unpaid" stackId="a" fill={COLORS.unpaid} radius={[6, 6, 0, 0]} maxBarSize={40} />
                        <Line dataKey="expenses" type="monotone" stroke={COLORS.expenses} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: COLORS.expenses }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
                  <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: COLORS.paid }} />{tr('Paid')}</span>
                  <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: COLORS.unpaid }} />{tr('Unpaid')}</span>
                  <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded" style={{ background: COLORS.expenses }} />{tr('Expenses')}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>{tr('Needs attention')}</CardTitle>
                <Link to="/invoices" className="flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">{tr('All invoices')} <ArrowRight className="size-3.5" /></Link>
              </CardHeader>
              <CardContent>
                {attention.length ? (
                  <ul className="grid gap-1">
                    {attention.map(({ inv, days }) => (
                      <li key={inv.id}>
                        <Link to={`/invoices/${inv.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{initials(inv.client?.name || '?')}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{inv.client?.name || '—'}</span>
                            <span className={cn('block text-xs', days < 0 ? 'font-medium text-red-600' : 'text-muted-foreground')}>{inv.number} · {dueLabel(days)}</span>
                          </span>
                          <span className="text-sm font-semibold tabular-nums">{money(totals(inv).balance, inv.currency)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                    <CircleCheck className="size-8 text-emerald-500" />
                    {tr('Nothing needs attention')}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>{tr('By status')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-6">
                  <div className="relative size-40 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={statusSum ? parts : [{ key: 'draft', name: '', value: 1 }]} dataKey="value" innerRadius={52} outerRadius={72} paddingAngle={statusSum ? 2 : 0} cornerRadius={4} stroke="none">
                          {(statusSum ? parts : [{ key: 'draft' as const }]).map((p) => <Cell key={p.key} fill={COLORS[p.key]} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-lg font-semibold tabular-nums">{short(statusSum)}</span>
                      <span className="text-[11px] text-muted-foreground">{tr('Total invoiced')}</span>
                    </div>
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
                  <ul className="grid gap-3.5">
                    {top.map((c) => (
                      <li key={c.name} className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{initials(c.name)}</span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1.5 flex justify-between gap-3 text-sm">
                            <span className="truncate font-medium">{c.name}</span>
                            <span className="tabular-nums"><b className="font-semibold">{money(c.total, currency)}</b> <span className="text-xs text-muted-foreground">{Math.round((c.total / topSum) * 100)}%</span></span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / maxTop) * 100}%` }} /></div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
