import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Segmented from '@/components/Segmented';
import DateRangeFilter from '@/components/DateRangeFilter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currenciesInUse, presetRange, profitAndLoss, type DateRange } from '@/lib/expenses';
import { formatDate, money, todayISO } from '@/lib/invoice';

type Preset = 'month' | 'quarter' | 'year' | 'lastYear' | 'custom';

const INCOME = '#5b4fe0';
const SPENT = '#f5a524';
const short = (v: number) => (Math.abs(v) >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(Math.round(v)));

export default function Reports() {
  const { state } = useStore();
  const tr = useTr();
  const lang = state.profile.uiLanguage;
  const today = todayISO();
  const [preset, setPreset] = useState<Preset>('year');
  const [custom, setCustom] = useState<DateRange>({ from: '', to: '' });
  const range = preset === 'custom' ? custom : presetRange(preset, today);

  const currencies = useMemo(() => currenciesInUse(state.invoices, state.expenses), [state.invoices, state.expenses]);
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked && currencies.includes(picked) ? picked : currencies[0];

  const hasRange = Boolean(range.from && range.to);
  const pl = useMemo(
    () => (currency && hasRange ? profitAndLoss(state.invoices, state.expenses, currency, range) : null),
    [state.invoices, state.expenses, currency, range.from, range.to, hasRange]
  );

  const presets: { label: string; range: DateRange }[] = [
    { label: tr('This month'), range: presetRange('month', today) },
    { label: tr('Last 3 months'), range: presetRange('quarter', today) },
    { label: tr('This year'), range: presetRange('year', today) },
  ];

  const longRange = (pl?.months.length ?? 0) > 12;
  const data = (pl?.months ?? []).map((m) => ({
    name: new Date(m.year, m.month, 1).toLocaleDateString(lang, longRange ? { month: 'short', year: '2-digit' } : { month: 'short' }),
    income: m.income,
    expenses: m.expenses,
  }));
  const maxCategory = Math.max(...(pl?.categories ?? []).map((c) => c.total), 1);

  return (
    <div>
      <PageHeader title={tr('Profit and loss')} description={hasRange ? `${formatDate(range.from)} – ${formatDate(range.to)}` : tr('Pick a date range')}>
        {currencies.length > 1 && currency && (
          <Segmented label={tr('Currency')} value={currency} onChange={setPicked} options={currencies.map((c) => ({ value: c, label: c }))} />
        )}
        <Segmented
          label={tr('Period')}
          value={preset}
          onChange={setPreset}
          options={[
            { value: 'month', label: tr('This month') },
            { value: 'quarter', label: tr('Last 3 months') },
            { value: 'year', label: tr('This year') },
            { value: 'lastYear', label: tr('Last year') },
          ].concat(preset === 'custom' ? [{ value: 'custom', label: tr('Custom') }] : []) as { value: Preset; label: string }[]}
        />
        <DateRangeFilter value={range} onChange={(r) => { setCustom(r); setPreset('custom'); }} lang={lang} presets={presets} />
      </PageHeader>

      {!currency ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="rounded-full bg-accent p-3 text-primary"><ChartNoAxesCombined className="size-6" /></span>
            <h3 className="text-lg font-semibold">{tr('Nothing to report yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Create invoices and add expenses, and your profit and loss shows up here.')}</p>
            <div className="flex gap-2">
              <Button asChild><Link to="/invoices/new">{tr('Create invoice')}</Link></Button>
              <Button asChild variant="outline"><Link to="/expenses">{tr('Add expense')}</Link></Button>
            </div>
          </CardContent>
        </Card>
      ) : !pl ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">{tr('Pick a date range')}</CardContent></Card>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="md:col-span-1">
              <CardContent className="grid gap-1.5 py-4">
                <span className="text-[13px] font-medium text-muted-foreground">{tr('Net income')}</span>
                <span className={`text-3xl font-semibold tracking-tight tabular-nums ${pl.net < 0 ? 'text-destructive' : ''}`}>{money(pl.net, currency)}</span>
                <span className="text-xs text-muted-foreground">{tr('Income minus expenses')}</span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-start justify-between gap-3 py-4">
                <div className="grid gap-1.5">
                  <span className="text-[13px] font-medium text-muted-foreground">{tr('Income')}</span>
                  <span className="text-xl font-semibold tabular-nums">{money(pl.income, currency)}</span>
                  <span className="text-xs text-muted-foreground">{tr('Money received on invoices')}</span>
                </div>
                <span className="rounded-lg bg-accent p-2 text-primary"><ArrowUpRight className="size-4" /></span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-start justify-between gap-3 py-4">
                <div className="grid gap-1.5">
                  <span className="text-[13px] font-medium text-muted-foreground">{tr('Expenses')}</span>
                  <span className="text-xl font-semibold tabular-nums">{money(pl.spent, currency)}</span>
                  <span className="text-xs text-muted-foreground">{tr('Money you spent')}</span>
                </div>
                <span className="rounded-lg bg-amber-50 p-2 text-amber-600"><ArrowDownRight className="size-4" /></span>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>{tr('Income and expenses')} <span className="font-normal text-muted-foreground">· {currency}</span></CardTitle></CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
                    <CartesianGrid vertical={false} stroke="#eceef5" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="#7a7e9c" />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#7a7e9c" tickFormatter={short} width={44} />
                    <Tooltip
                      cursor={{ fill: '#f3f2fe' }}
                      formatter={(v, name) => [money(Number(v), currency), name === 'income' ? tr('Income') : tr('Expenses')]}
                      contentStyle={{ borderRadius: 8, border: '1px solid #e7e8f1', fontSize: 12 }}
                    />
                    <Bar dataKey="income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="expenses" fill={SPENT} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex gap-4 text-[13px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: INCOME }} />{tr('Income')}</span>
                <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: SPENT }} />{tr('Expenses')}</span>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>{tr('Expenses by category')}</CardTitle></CardHeader>
              <CardContent className="grid gap-4">
                {pl.categories.length === 0 && <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>}
                {pl.categories.map((c) => (
                  <div key={c.category} className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{tr(c.category)}</span>
                      <span className="tabular-nums">{money(c.total, currency)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(c.total / maxCategory) * 100}%`, background: SPENT }} /></div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>{tr('Biggest expenses')}</CardTitle></CardHeader>
              <CardContent>
                {pl.top.length === 0 && <p className="text-sm text-muted-foreground">{tr('Nothing to show yet')}</p>}
                <ul className="divide-y">
                  {pl.top.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                      <span className="grid min-w-0">
                        <span className="truncate font-medium">{x.description}</span>
                        <span className="text-xs text-muted-foreground">{formatDate(x.date)} · {tr(x.category)}</span>
                      </span>
                      <span className="font-medium whitespace-nowrap tabular-nums">{money(x.amount, x.currency)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
