import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, FilePlus, MoreHorizontal, Plus, Repeat, Search, Send, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Segmented from '@/components/Segmented';
import StatusBadge from '@/components/StatusBadge';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { nextInvoiceNumber, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { addMonthsISO, dueDateFor, effectiveStatus, formatDate, money, totals } from '@/lib/invoice';
import { createNextInvoice } from '@/lib/repeat';
import type { Invoice } from '@/lib/types';
import { cap } from '@/components/StatusBadge';

type Filter = 'all' | 'draft' | 'sent' | 'overdue' | 'paid';

export default function Invoices() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [deleting, setDeleting] = useState<Invoice | null>(null);

  const rows = useMemo(
    () =>
      state.invoices
        .map((inv) => ({ inv, status: effectiveStatus(inv), T: totals(inv) }))
        .sort((a, b) => (b.inv.date || '').localeCompare(a.inv.date || '') || b.inv.createdAt - a.inv.createdAt),
    [state.invoices]
  );
  const counts = rows.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  const visible = rows.filter(
    (r) => (filter === 'all' || r.status === filter) && `${r.inv.number} ${r.inv.client?.name || ''}`.toLowerCase().includes(q.toLowerCase())
  );

  // Builds next month's draft from a monthly invoice and opens it.
  const repeatInvoice = (inv: Invoice) => {
    const number = nextInvoiceNumber(state, addMonthsISO(inv.date, 1));
    const { next, source } = createNextInvoice(inv, number);
    dispatch({ type: 'invoice/save', invoice: source });
    dispatch({ type: 'invoice/save', invoice: next });
    toast.success(tr("Next month's invoice created as a draft"));
    navigate(`/invoices/${next.id}`);
  };

  const advance = (inv: Invoice, total: number) => {
    if (inv.status === 'draft') dispatch({ type: 'invoice/status', id: inv.id, status: 'sent' });
    else dispatch({ type: 'invoice/save', invoice: { ...inv, status: 'paid', amountPaid: total } });
  };

  const filters: Filter[] = ['all', 'draft', 'sent', 'overdue', 'paid'];

  return (
    <div>
      <PageHeader
        title={tr('Invoices')}
        description={rows.length === 1 ? tr('{n} invoice', { n: 1 }) : tr('{n} invoices', { n: rows.length })}
      >
        <Button asChild><Link to="/invoices/new"><Plus /> {tr('Add invoice')}</Link></Button>
      </PageHeader>

      <Card className="overflow-hidden py-0">
        {rows.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="rounded-full bg-accent p-3 text-primary"><FilePlus className="size-6" /></span>
            <h3 className="text-lg font-semibold">{tr('No invoices yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Create your first invoice. It takes about a minute.')}</p>
            <Button asChild><Link to="/invoices/new"><Plus /> {tr('Create invoice')}</Link></Button>
          </CardContent>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b p-4">
              <Segmented
                value={filter}
                onChange={setFilter}
                options={filters.map((f) => ({ value: f, label: `${tr(cap(f))} ${f === 'all' ? rows.length : counts[f] || 0}` }))}
              />
              <div className="relative ml-auto w-full sm:w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input className="pl-8" placeholder={tr('Search invoices…')} value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{tr('Number')}</TableHead>
                  <TableHead>{tr('Client')}</TableHead>
                  <TableHead>{tr('Date')}</TableHead>
                  <TableHead>{tr('Due')}</TableHead>
                  <TableHead>{tr('Status')}</TableHead>
                  <TableHead className="text-right">{tr('Total')}</TableHead>
                  <TableHead className="text-right">{tr('Balance')}</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(({ inv, status, T }) => (
                  <TableRow key={inv.id} className="cursor-pointer" onClick={() => navigate(`/invoices/${inv.id}`)}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {inv.number}
                      {inv.repeat === 'monthly' && <Repeat className="ml-1.5 inline size-3.5 text-muted-foreground" aria-label={tr('Repeats monthly')} />}
                    </TableCell>
                    <TableCell className="max-w-56 truncate">{inv.client?.name || <span className="text-muted-foreground">{tr('No client')}</span>}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(inv.date)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(dueDateFor(inv))}</TableCell>
                    <TableCell><StatusBadge status={status} /></TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">{money(T.total, inv.currency)}</TableCell>
                    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">{money(T.balance, inv.currency)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={tr('Actions')}><MoreHorizontal /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {inv.status !== 'paid' && (
                              <DropdownMenuItem onSelect={() => advance(inv, T.total)}>
                                {inv.status === 'draft' ? <Send /> : <Check />}
                                {inv.status === 'draft' ? tr('Mark sent') : tr('Mark paid')}
                              </DropdownMenuItem>
                            )}
                            {inv.repeat === 'monthly' && !inv.nextCreated && inv.status !== 'draft' && (
                              <DropdownMenuItem onSelect={() => repeatInvoice(inv)}><Repeat /> {tr('Create next month')}</DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(inv)}><Trash2 /> {tr('Delete')}</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {visible.length === 0 && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">{tr('No invoices match.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={tr('Delete {number}?', { number: deleting?.number ?? '' })}
        message={tr('This cannot be undone.')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { if (deleting) dispatch({ type: 'invoice/delete', id: deleting.id }); setDeleting(null); }}
      />
    </div>
  );
}
