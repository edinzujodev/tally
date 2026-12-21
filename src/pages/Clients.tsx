import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import ClientDialog from '@/components/ClientForm';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { money, totals } from '@/lib/invoice';
import type { Client } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Stat { count: number; outstanding: Record<string, number> }

export default function Clients() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [deleting, setDeleting] = useState<Client | null>(null);

  const stats = useMemo(() => {
    const m: Record<string, Stat> = {};
    for (const inv of state.invoices) {
      if (!inv.clientId) continue;
      const t = totals(inv);
      m[inv.clientId] ||= { count: 0, outstanding: {} };
      m[inv.clientId].count++;
      if (inv.status !== 'paid' && inv.status !== 'draft' && t.balance > 0) {
        m[inv.clientId].outstanding[inv.currency] = (m[inv.clientId].outstanding[inv.currency] || 0) + t.balance;
      }
    }
    return m;
  }, [state.invoices]);

  const archivedCount = state.clients.filter((c) => c.archived).length;
  const active = state.clients.length - archivedCount;
  const list = state.clients.filter(
    (c) => (showArchived || !c.archived) && [c.name, c.email, c.city, c.country].join(' ').toLowerCase().includes(q.toLowerCase())
  );

  const save = (client: Client) => {
    dispatch({ type: 'client/save', client });
    setEditing(null);
  };

  const deleteCount = deleting ? stats[deleting.id]?.count || 0 : 0;

  return (
    <div>
      <PageHeader
        title={tr('Clients')}
        description={`${active === 1 ? tr('{n} client', { n: active }) : tr('{n} clients', { n: active })}${archivedCount > 0 ? ` · ${tr('{n} archived', { n: archivedCount })}` : ''}`}
      >
        <Button onClick={() => setEditing('new')}><Plus /> {tr('Add client')}</Button>
      </PageHeader>

      <Card className="overflow-hidden py-0">
        {state.clients.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="rounded-full bg-accent p-3 text-primary"><UserPlus className="size-6" /></span>
            <h3 className="text-lg font-semibold">{tr('No clients yet')}</h3>
            <p className="max-w-md text-sm text-muted-foreground">{tr('Add the people and companies you bill. You can also create a client right from the invoice editor.')}</p>
            <Button onClick={() => setEditing('new')}><Plus /> {tr('Add your first client')}</Button>
          </CardContent>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4 border-b p-4">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input className="pl-8" placeholder={tr('Search clients…')} value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              {archivedCount > 0 && (
                <div className="flex items-center gap-2">
                  <Checkbox id="show-archived" checked={showArchived} onCheckedChange={(v) => setShowArchived(v === true)} />
                  <Label htmlFor="show-archived" className="font-normal">{tr('Show archived')}</Label>
                </div>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{tr('Client')}</TableHead>
                  <TableHead>{tr('Contact')}</TableHead>
                  <TableHead>{tr('Location')}</TableHead>
                  <TableHead className="text-right">{tr('Hourly rate')}</TableHead>
                  <TableHead className="text-right">{tr('Invoices')}</TableHead>
                  <TableHead className="text-right">{tr('Outstanding')}</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((c) => {
                  const s = stats[c.id];
                  const out = s ? Object.entries(s.outstanding) : [];
                  return (
                    <TableRow key={c.id} className={cn('cursor-pointer', c.archived && 'opacity-60')} onClick={() => setEditing(c)}>
                      <TableCell>
                        <div className="flex items-center gap-2 font-medium">{c.name} {c.archived && <Badge variant="draft">{tr('Archived')}</Badge>}</div>
                        {c.vatId && <div className="text-xs text-muted-foreground">{tr('VAT {id}', { id: c.vatId })}</div>}
                      </TableCell>
                      <TableCell>
                        <div>{c.contactName}</div>
                        <div className="text-xs text-muted-foreground">{c.email}</div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{[c.city, c.country].filter(Boolean).join(', ')}</TableCell>
                      <TableCell className="text-right tabular-nums">{Number(c.hourlyRate) ? money(c.hourlyRate, c.currency || state.profile.defaultCurrency) : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{s?.count || 0}</TableCell>
                      <TableCell className="text-right tabular-nums">{out.length ? out.map(([cur, v]) => <div key={cur}>{money(v, cur)}</div>) : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {!c.archived && <Button asChild variant="outline" size="sm"><Link to={`/invoices/new?client=${c.id}`}>{tr('New invoice')}</Link></Button>}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={tr('Actions')}><MoreHorizontal /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setEditing(c)}><Pencil /> {tr('Edit')}</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => dispatch({ type: 'client/archive', id: c.id, archived: !c.archived })}>
                                {c.archived ? <ArchiveRestore /> : <Archive />} {c.archived ? tr('Restore') : tr('Archive')}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(c)}><Trash2 /> {tr('Delete')}</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {list.length === 0 && <TableRow className="hover:bg-transparent"><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">{tr('No clients match “{q}”.', { q })}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </>
        )}
      </Card>

      <ClientDialog
        open={editing !== null}
        title={editing === 'new' || editing === null ? tr('Add client') : tr('Edit {name}', { name: editing.name })}
        initial={editing === 'new' ? null : editing}
        onSave={save}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={tr('Delete {name}?', { name: deleting?.name ?? '' })}
        message={deleteCount ? tr('{n} invoice(s) keep a copy of the client details.', { n: deleteCount }) : tr('This cannot be undone.')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { if (deleting) dispatch({ type: 'client/delete', id: deleting.id }); setDeleting(null); }}
      />
    </div>
  );
}
