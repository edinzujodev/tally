import { useMemo, useState } from 'react';
import { Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Field from '@/components/Field';
import ConfirmDialog from '@/components/ConfirmDialog';
import DateRangeFilter from '@/components/DateRangeFilter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { uid, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currencyOptions, formatDate, money, todayISO } from '@/lib/invoice';
import { EXPENSE_CATEGORIES, inRange } from '@/lib/expenses';
import type { Expense } from '@/lib/types';

const ALL = '__all';

const blank = (currency: string): Expense => ({
  id: uid(), date: todayISO(), description: '', vendor: '', category: 'Other', amount: '', currency, createdAt: Date.now(),
});

function ExpenseDialog({ initial, currency, onSave, onClose }: { initial: Expense | null; currency: string; onSave: (e: Expense) => void; onClose: () => void }) {
  const tr = useTr();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={tr('Close')} className="sm:max-w-lg">
        <ExpenseForm key={initial?.id ?? 'new'} initial={initial} currency={currency} onSave={onSave} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ExpenseForm({ initial, currency, onSave, onClose }: { initial: Expense | null; currency: string; onSave: (e: Expense) => void; onClose: () => void }) {
  const tr = useTr();
  const [e, setE] = useState<Expense>(() => initial ?? blank(currency));
  const set = (k: keyof Expense) => (ev: React.ChangeEvent<HTMLInputElement>) => setE({ ...e, [k]: ev.target.value });
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!e.description.trim() || !(Number(e.amount) > 0) || !e.date) return;
    onSave({ ...e, description: e.description.trim(), vendor: e.vendor.trim() });
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>{initial ? tr('Edit expense') : tr('Add expense')}</DialogTitle>
        <DialogDescription>{tr('Money you spent on your business.')}</DialogDescription>
      </DialogHeader>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field className="sm:col-span-2" label={tr('Description *')}><Input autoFocus required value={e.description} onChange={set('description')} placeholder={tr('e.g. Domain renewal')} /></Field>
        <Field label={tr('Date')}><Input type="date" required value={e.date} onChange={set('date')} /></Field>
        <Field label={tr('Vendor')}><Input value={e.vendor} onChange={set('vendor')} placeholder={tr('Optional')} /></Field>
        <Field label={tr('Category')}>
          <Select value={e.category} onValueChange={(v) => setE({ ...e, category: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{tr(c)}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <Field label={tr('Amount *')}><Input type="number" min="0" step="any" required value={e.amount} onChange={set('amount')} placeholder="0.00" /></Field>
          <Field label={tr('Currency')}>
            <Select value={e.currency} onValueChange={(v) => setE({ ...e, currency: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{currencyOptions(e.currency).map((c) => <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
        <DialogFooter className="sm:col-span-2">
          <Button type="button" variant="outline" onClick={onClose}>{tr('Cancel')}</Button>
          <Button type="submit">{initial ? tr('Save expense') : tr('Add expense')}</Button>
        </DialogFooter>
      </form>
    </>
  );
}

export default function Expenses() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });

  const visible = useMemo(
    () =>
      state.expenses
        .filter((x) => category === ALL || x.category === category)
        .filter((x) => (!range.from && !range.to) || inRange(x.date, range))
        .filter((x) => `${x.description} ${x.vendor}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [state.expenses, category, range, q]
  );
  const totalsByCurrency = useMemo(() => {
    const m: Record<string, number> = {};
    for (const x of visible) m[x.currency] = (m[x.currency] || 0) + (Number(x.amount) || 0);
    return Object.entries(m);
  }, [visible]);

  return (
    <div>
      <PageHeader title={tr('Expenses')} description={tr('Record what you spend, to see your profit in Reports.')}>
        <Button onClick={() => setEditing('new')}><Plus /> {tr('Add expense')}</Button>
      </PageHeader>

      <Card className="overflow-hidden py-0">
        {state.expenses.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="rounded-full bg-accent p-3 text-primary"><Receipt className="size-6" /></span>
            <h3 className="text-lg font-semibold">{tr('No expenses yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Add your costs, such as software or travel, and Tally shows your profit and loss.')}</p>
            <Button onClick={() => setEditing('new')}><Plus /> {tr('Add expense')}</Button>
          </CardContent>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b p-3">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input className="pl-8" placeholder={tr('Search expenses…')} value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{tr('All categories')}</SelectItem>
                  {EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{tr(c)}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="ml-auto"><DateRangeFilter value={range} onChange={setRange} lang={state.profile.uiLanguage} /></div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{tr('Date')}</TableHead>
                  <TableHead>{tr('Description')}</TableHead>
                  <TableHead>{tr('Category')}</TableHead>
                  <TableHead className="text-right">{tr('Amount')}</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((x) => (
                  <TableRow key={x.id} className="cursor-pointer" onClick={() => setEditing(x)}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(x.date)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{x.description}</div>
                      {x.vendor && <div className="text-xs text-muted-foreground">{x.vendor}</div>}
                    </TableCell>
                    <TableCell><Badge variant="secondary">{tr(x.category)}</Badge></TableCell>
                    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">{money(x.amount, x.currency)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-0.5">
                        <Button variant="ghost" size="icon-sm" aria-label={tr('Edit')} onClick={() => setEditing(x)}><Pencil /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={tr('Delete')} onClick={() => setDeleting(x)}><Trash2 /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {visible.length === 0 && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">{tr('No expenses match.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
            {totalsByCurrency.length > 0 && (
              <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 border-t px-4 py-3 text-sm">
                <span className="text-muted-foreground">{tr('Total')}</span>
                {totalsByCurrency.map(([cur, v]) => <span key={cur} className="font-semibold tabular-nums">{money(v, cur)}</span>)}
              </div>
            )}
          </>
        )}
      </Card>

      {editing && (
        <ExpenseDialog
          initial={editing === 'new' ? null : editing}
          currency={state.profile.defaultCurrency || 'BAM'}
          onClose={() => setEditing(null)}
          onSave={(expense) => { dispatch({ type: 'expense/save', expense }); setEditing(null); }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={tr('Delete this expense?')}
        message={deleting ? `${deleting.description} · ${money(deleting.amount, deleting.currency)}. ${tr('This cannot be undone.')}` : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { if (deleting) dispatch({ type: 'expense/delete', id: deleting.id }); setDeleting(null); }}
      />
    </div>
  );
}
