import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Download, FilePlus, ListFilter, MoreHorizontal, Plus, Repeat, Search, Send, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import UnderlineTabs from '@/components/UnderlineTabs';
import DateRangeFilter from '@/components/DateRangeFilter';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Field from '@/components/Field';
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
import { downloadFile, invoicesCsv } from '@/lib/data';
import { inRange } from '@/lib/expenses';
import { cn } from '@/lib/utils';
import type { Invoice } from '@/lib/types';

type Tab = 'all' | 'unpaid' | 'pending' | 'paid' | 'archived';
type SortKey = 'number' | 'client' | 'date' | 'due' | 'status' | 'total' | 'balance';
const PAGE_SIZE = 10;
const ALL = '__all';

export default function Invoices() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [range, setRange] = useState({ from: '', to: '' });
  const [clientId, setClientId] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Invoice | null>(null);

  const rows = useMemo(
    () => state.invoices.map((inv) => ({ inv, status: effectiveStatus(inv), due: dueDateFor(inv), T: totals(inv) })),
    [state.invoices]
  );
  const live = rows.filter((r) => !r.inv.archived);
  const counts: Record<Tab, number> = {
    all: live.length,
    unpaid: live.filter((r) => r.status === 'sent' || r.status === 'overdue').length,
    pending: live.filter((r) => r.status === 'draft').length,
    paid: live.filter((r) => r.status === 'paid').length,
    archived: rows.length - live.length,
  };
  const inTab = (r: (typeof rows)[number]) =>
    tab === 'archived' ? Boolean(r.inv.archived)
      : !r.inv.archived && (tab === 'all' || (tab === 'unpaid' ? r.status === 'sent' || r.status === 'overdue' : tab === 'pending' ? r.status === 'draft' : r.status === 'paid'));

  const clientNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of rows) if (r.inv.clientId && r.inv.client) seen.set(r.inv.clientId, r.inv.client.name);
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [rows]);
  const currencies = useMemo(() => [...new Set(rows.map((r) => r.inv.currency))].sort(), [rows]);
  const extraFilters = (clientId !== ALL ? 1 : 0) + (currency !== ALL ? 1 : 0);

  const sortValue = (r: (typeof rows)[number], key: SortKey): string | number => {
    switch (key) {
      case 'number': return r.inv.number;
      case 'client': return (r.inv.client?.name || '').toLowerCase();
      case 'date': return r.inv.date || '';
      case 'due': return r.due || '';
      case 'status': return r.status;
      case 'total': return r.T.total;
      default: return r.T.balance;
    }
  };
  const visible = rows
    .filter(inTab)
    .filter((r) => `${r.inv.number} ${r.inv.client?.name || ''}`.toLowerCase().includes(q.toLowerCase()))
    .filter((r) => (!range.from && !range.to) || inRange(r.inv.date, range))
    .filter((r) => clientId === ALL || r.inv.clientId === clientId)
    .filter((r) => currency === ALL || r.inv.currency === currency)
    .sort((a, b) => {
      const x = sortValue(a, sort.key), y = sortValue(b, sort.key);
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
      return (sort.dir === 'asc' ? c : -c) || b.inv.createdAt - a.inv.createdAt;
    });
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'date' || key === 'due' || key === 'total' || key === 'balance' ? 'desc' : 'asc' }));
    setPage(1);
  };
  const SortHead = ({ k, children, right }: { k: SortKey; children: string; right?: boolean }) => {
    const Icon = sort.key !== k ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <TableHead className={right ? 'text-right' : undefined} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => toggleSort(k)} className={cn('inline-flex items-center gap-1 hover:text-foreground', right && 'flex-row-reverse', sort.key === k && 'text-foreground')}>
          {children}<Icon className="size-3.5" />
        </button>
      </TableHead>
    );
  };

  const exportCsv = () => {
    downloadFile('invoices.csv', invoicesCsv(visible.map((r) => r.inv)), 'text/csv;charset=utf-8');
    toast.success(tr('{n} invoices exported', { n: visible.length }));
  };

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

  return (
    <div>
      <PageHeader
        title={tr('Invoices')}
        description={state.invoices.length === 1 ? tr('{n} invoice', { n: 1 }) : tr('{n} invoices', { n: state.invoices.length })}
      >
        <Button asChild><Link to="/invoices/new"><Plus /> {tr('Add invoice')}</Link></Button>
      </PageHeader>

      <Card className="overflow-hidden py-0">
        {state.invoices.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="rounded-full bg-accent p-3 text-primary"><FilePlus className="size-6" /></span>
            <h3 className="text-lg font-semibold">{tr('No invoices yet')}</h3>
            <p className="max-w-sm text-sm text-muted-foreground">{tr('Create your first invoice. It takes about a minute.')}</p>
            <Button asChild><Link to="/invoices/new"><Plus /> {tr('Create invoice')}</Link></Button>
          </CardContent>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-4 border-b px-4">
              <UnderlineTabs
                value={tab}
                onChange={(v) => { setTab(v); setPage(1); }}
                options={([['all', 'All'], ['unpaid', 'Unpaid'], ['pending', 'Pending'], ['paid', 'Paid'], ['archived', 'Archived']] as const).map(([v, l]) => ({ value: v, label: tr(l), count: counts[v] }))}
              />
              <div className="flex flex-wrap items-center gap-2 py-2">
                <DateRangeFilter value={range} onChange={(r) => { setRange(r); setPage(1); }} lang={state.profile.uiLanguage} />
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="bg-card">
                      <ListFilter className="text-muted-foreground" /> {tr('Filters')}
                      {extraFilters > 0 && <Badge className="ml-0.5 px-1.5 py-0">{extraFilters}</Badge>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="grid w-72 gap-3">
                    <Field label={tr('Client')}>
                      <Select value={clientId} onValueChange={(v) => { setClientId(v); setPage(1); }}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL}>{tr('All clients')}</SelectItem>
                          {clientNames.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={tr('Currency')}>
                      <Select value={currency} onValueChange={(v) => { setCurrency(v); setPage(1); }}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL}>{tr('All currencies')}</SelectItem>
                          {currencies.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Button variant="ghost" size="sm" className="justify-self-end" onClick={() => { setClientId(ALL); setCurrency(ALL); setPage(1); }}>{tr('Reset filters')}</Button>
                  </PopoverContent>
                </Popover>
                <Button variant="outline" className="bg-card" onClick={exportCsv} disabled={visible.length === 0}><Download className="text-muted-foreground" /> {tr('Export')}</Button>
              </div>
            </div>
            <div className="border-b p-3">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input className="pl-8" placeholder={tr('Search invoices…')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <SortHead k="number">{tr('Number')}</SortHead>
                  <SortHead k="client">{tr('Client')}</SortHead>
                  <SortHead k="date">{tr('Date')}</SortHead>
                  <SortHead k="due">{tr('Due')}</SortHead>
                  <SortHead k="status">{tr('Status')}</SortHead>
                  <SortHead k="total" right>{tr('Total')}</SortHead>
                  <SortHead k="balance" right>{tr('Balance')}</SortHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map(({ inv, status, due, T }) => (
                  <TableRow key={inv.id} className="cursor-pointer" onClick={() => navigate(`/invoices/${inv.id}`)}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {inv.number}
                      {inv.repeat === 'monthly' && <Repeat className="ml-1.5 inline size-3.5 text-muted-foreground" aria-label={tr('Repeats monthly')} />}
                    </TableCell>
                    <TableCell className="max-w-56 truncate">{inv.client?.name || <span className="text-muted-foreground">{tr('No client')}</span>}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(inv.date)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(due)}</TableCell>
                    <TableCell>{inv.archived ? <Badge variant="archived">{tr('Archived')}</Badge> : <StatusBadge status={status} />}</TableCell>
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
                            <DropdownMenuItem onSelect={() => dispatch({ type: 'invoice/archive', id: inv.id, archived: !inv.archived })}>
                              {inv.archived ? <ArchiveRestore /> : <Archive />} {inv.archived ? tr('Restore') : tr('Archive')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(inv)}><Trash2 /> {tr('Delete')}</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {shown.length === 0 && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">{tr('No invoices match.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
            {visible.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
                <span>{tr('Showing {from}–{to} of {n}', { from: (current - 1) * PAGE_SIZE + 1, to: Math.min(current * PAGE_SIZE, visible.length), n: visible.length })}</span>
                {pages > 1 && (
                  <nav className="flex items-center gap-1" aria-label={tr('Pages')}>
                    <Button variant="ghost" size="icon-sm" aria-label={tr('Previous page')} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
                    {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                      <Button key={n} variant={n === current ? 'outline' : 'ghost'} size="icon-sm" aria-current={n === current ? 'page' : undefined} className={cn(n === current && 'border-primary text-primary')} onClick={() => setPage(n)}>{n}</Button>
                    ))}
                    <Button variant="ghost" size="icon-sm" aria-label={tr('Next page')} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight /></Button>
                  </nav>
                )}
              </div>
            )}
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
