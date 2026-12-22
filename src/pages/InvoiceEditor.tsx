import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { DayPicker, type DateRange } from 'react-day-picker';
import 'react-day-picker/style.css';
import { ArrowLeft, CalendarRange, Check, Copy, Download, FileX, ImagePlus, MoreHorizontal, Plus, Save, Trash2, UserPlus, X } from 'lucide-react';
import ClientDialog from '@/components/ClientForm';
import ConfirmDialog from '@/components/ConfirmDialog';
import Field from '@/components/Field';
import InvoiceStyleFields from '@/components/InvoiceStyleFields';
import InvoiceDocument from '@/components/InvoiceDocument';
import StatusBadge, { cap } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { nextInvoiceNumber, uid, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import {
  LANGUAGES, STATUSES, TERMS, UNITS, dueDateFor, effectiveStatus, formatDate, labels, lineAmount, money, newItem, periodText,
  termOptionLabel, todayISO, totals, unitLabel,
} from '@/lib/invoice';
import { normLang, type Labels } from '@/lib/i18n';
import { exportElementToPdf } from '@/lib/pdf';
import { DAY_LOCALES, enGB, fromISO, toISO } from '@/lib/day-locales';
import type { AppData, Client, Invoice, Item, Profile, Status } from '@/lib/types';
import { cn } from '@/lib/utils';

const snapshotProfile = (p: Profile) => ({
  name: p.name, address: p.address, city: p.city, zip: p.zip, country: p.country, vatId: p.vatId,
});

// Hourly lines always take the client's hourly rate.
function withRate(items: Item[], client?: Client | null): Item[] {
  const rate = Number(client?.hourlyRate) || 0;
  if (!rate) return items;
  return items.map((it) => (it.unit === 'hrs' ? { ...it, rate } : it));
}

// A textarea that grows to fit its text, so long descriptions are never cut off.
function AutoGrow({ className, ...props }: ComponentProps<typeof Textarea>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <Textarea ref={ref} rows={1} className={cn('min-h-9 resize-none overflow-hidden py-1.5', className)} {...props} />;
}

function PeriodPicker({ item, t, lang, onChange }: { item: Item; t: Labels; lang: string; onChange: (p: Partial<Item>) => void }) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  const text = periodText(item);
  const selected: DateRange = { from: fromISO(item.dateFrom), to: fromISO(item.dateTo) };
  const pick = (_range: DateRange | undefined, day: Date) => {
    // Click 1 sets the start; click 2 sets the end (same day twice = single day).
    const from = fromISO(item.dateFrom), to = fromISO(item.dateTo);
    if (from && !to) {
      const [a, b] = day < from ? [day, from] : [from, day];
      onChange({ dateFrom: toISO(a), dateTo: toISO(b) });
      setOpen(false);
    } else {
      onChange({ dateFrom: toISO(day), dateTo: '' });
    }
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={cn('h-9 w-full justify-start px-2.5 font-normal', !text && 'text-muted-foreground')}>
          <CalendarRange className="size-4 text-muted-foreground" />
          <span className="truncate text-[13px]">{text || 'dd/mm/yyyy – dd/mm/yyyy'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-2">
        <DayPicker mode="range" selected={selected} onSelect={pick as never} locale={DAY_LOCALES[normLang(lang)] || enGB} weekStartsOn={1} defaultMonth={selected.from || new Date()} showOutsideDays />
        <div className="flex items-center justify-between border-t px-2 pt-2">
          <span className="text-xs text-muted-foreground">{item.dateFrom && !item.dateTo ? t.to + '…' : ''}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => { onChange({ dateFrom: '', dateTo: '' }); setOpen(false); }}>{tr('Clear')}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function blankInvoice(state: AppData): Invoice {
  const p = state.profile;
  return {
    id: uid(),
    number: nextInvoiceNumber(state, todayISO()),
    status: 'draft',
    language: p.defaultLanguage || 'en-US',
    currency: p.defaultCurrency || 'BAM',
    date: todayISO(),
    terms: '15',
    customDueDate: '',
    poNumber: '',
    clientId: '',
    client: null,
    from: snapshotProfile(p),
    items: [newItem()],
    taxes: [],
    amountPaid: 0,
    repeat: 'none',
    nextCreated: false,
    bank: p.bankDetails || '',
    note: (p.defaultNotes || {})[p.defaultLanguage || 'en-US'] || '',
    footer: p.defaultFooter || '',
    logo: p.logo || '',
    color: p.invoiceColor,
    style: p.invoiceStyle,
    signature: p.signature || '',
    createdAt: Date.now(),
  };
}

export default function InvoiceEditor() {
  const { id } = useParams();
  const { state, dispatch } = useStore();
  const tr = useTr();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const existing = id ? state.invoices.find((i) => i.id === id) : undefined;

  const [inv, setInv] = useState<Invoice>(() => {
    if (existing) return structuredClone(existing);
    const draft = blankInvoice(state);
    const cid = params.get('client');
    const client = cid ? state.clients.find((c) => c.id === cid) : undefined;
    if (client) Object.assign(draft, { clientId: client.id, client: { ...client }, currency: client.currency || draft.currency, items: withRate(draft.items, client) });
    return draft;
  });
  const [dirty, setDirty] = useState(!existing);
  const [clientModal, setClientModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (id && !existing) {
    return (
      <Card><CardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <FileX className="size-8 text-muted-foreground" />
        <h3 className="text-lg font-semibold">{tr('Invoice not found')}</h3>
        <Button asChild><Link to="/invoices">{tr('Back to invoices')}</Link></Button>
      </CardContent></Card>
    );
  }

  const t = labels(inv.language);
  const T = totals(inv);
  const m = (v: number | string) => money(v, inv.currency, inv.language);
  const update = (patch: Partial<Invoice>) => { setInv((x) => ({ ...x, ...patch })); setDirty(true); };
  const updateFrom = (k: keyof Invoice['from']) => (e: React.ChangeEvent<HTMLInputElement>) => update({ from: { ...inv.from, [k]: e.target.value } });
  const updateItem = (itemId: string, patch: Partial<Item>) => update({ items: inv.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) });
  const updateTax = (taxId: string, patch: Partial<{ name: string; rate: string }>) => update({ taxes: inv.taxes.map((x) => (x.id === taxId ? { ...x, ...patch } : x)) });

  // A new invoice's number follows its date's year when numbers include the year.
  const changeDate = (date: string) => {
    const patch: Partial<Invoice> = { date };
    if (!existing && state.profile.numbering.includeYear && date.slice(0, 4) !== inv.date.slice(0, 4)) patch.number = nextInvoiceNumber(state, date);
    update(patch);
  };

  // Switching to Hour pulls the client's hourly rate; switching away drops it if it was that auto-filled rate.
  const changeUnit = (it: Item, unit: string) => {
    const hourly = Number(inv.client?.hourlyRate) || 0;
    const patch: Partial<Item> = { unit };
    if (unit === 'hrs' && hourly && !Number(it.rate)) patch.rate = hourly;
    else if (unit === 'hrs' && hourly && it.unit !== 'hrs') patch.rate = hourly;
    else if (unit !== 'hrs' && hourly && Number(it.rate) === hourly) patch.rate = 0;
    updateItem(it.id, patch);
  };

  const changeLanguage = (lang: string) => {
    const notes = state.profile.defaultNotes || {};
    const untouched = !inv.note || Object.values(notes).includes(inv.note);
    update({ language: lang, ...(untouched ? { note: notes[lang] || '' } : {}) });
  };

  const pickClient = (cid: string) => {
    if (cid === '__new') return setClientModal(true);
    const c = state.clients.find((x) => x.id === cid);
    update({ clientId: c?.id || '', client: c ? { ...c } : null, items: withRate(inv.items, c), ...(c?.currency ? { currency: c.currency } : {}) });
  };

  const createClient = (client: Client) => {
    dispatch({ type: 'client/save', client });
    update({ clientId: client.id, client: { ...client }, items: withRate(inv.items, client), ...(client.currency ? { currency: client.currency } : {}) });
    setClientModal(false);
  };

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { toast.error(tr('Please choose an image under 1.5 MB.')); return; }
    const reader = new FileReader();
    reader.onload = () => update({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const save = (patch: Partial<Invoice> = {}) => {
    const toSave: Invoice = { ...inv, ...patch, updatedAt: Date.now() };
    toSave.items = toSave.items.filter((it) => it.description.trim() || Number(it.rate) || toSave.items.length === 1);
    setInv(toSave);
    dispatch({ type: 'invoice/save', invoice: toSave });
    setDirty(false);
    toast.success(tr('Invoice saved'));
    if (!id) navigate(`/invoices/${toSave.id}`, { replace: true });
  };

  const exportPdf = async () => {
    if (!docRef.current) return;
    setBusy(true);
    try {
      await exportElementToPdf(docRef.current, `${inv.number || 'invoice'}.pdf`);
    } catch (err) {
      console.error(err);
      toast.error(tr('Could not create the PDF:') + ' ' + (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    dispatch({ type: 'invoice/delete', id: inv.id });
    navigate('/invoices');
  };

  const duplicate = () => {
    const copy: Invoice = {
      ...structuredClone(inv), id: uid(), number: nextInvoiceNumber(state, todayISO()), status: 'draft',
      date: todayISO(), amountPaid: 0, createdAt: Date.now(), repeat: 'none', nextCreated: false,
      items: inv.items.map((it) => ({ ...it, id: uid() })),
    };
    dispatch({ type: 'invoice/save', invoice: copy });
    toast.success(tr('Duplicated as a new draft'));
    navigate(`/invoices/${copy.id}`);
  };

  const status = effectiveStatus(inv);
  const clients = state.clients.filter((c) => !c.archived || c.id === inv.clientId);

  return (
    <div>
      <div className="sticky top-0 z-30 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button asChild variant="ghost" size="sm"><Link to="/invoices"><ArrowLeft /> {tr('Invoices')}</Link></Button>
        <Separator orientation="vertical" className="h-6" />
        <h1 className="text-lg font-semibold">{inv.number}</h1>
        <StatusBadge status={status} />
        {dirty && <span className="flex items-center gap-1.5 text-xs font-medium text-warning"><i className="size-1.5 rounded-full bg-warning" /> {tr('Unsaved changes')}</span>}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" onClick={exportPdf} disabled={busy}><Download /> {busy ? tr('Exporting…') : 'PDF'}</Button>
          <Button onClick={() => save()}><Save /> {tr('Save')}</Button>
          {existing && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label={tr('Actions')}><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={duplicate}><Copy /> {tr('Duplicate')}</DropdownMenuItem>
                {inv.status !== 'paid' && <DropdownMenuItem onSelect={() => save({ status: 'paid', amountPaid: T.total })}><Check /> {tr('Mark paid')}</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}><Trash2 /> {tr('Delete')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid min-w-0 content-start gap-5">
          <Card>
            <CardHeader><CardTitle>{t.billTo}</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid content-start gap-3">
                <Select value={inv.clientId || undefined} onValueChange={pickClient}>
                  <SelectTrigger><SelectValue placeholder={tr('Choose a client…')} /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    <SelectItem value="__new"><span className="flex items-center gap-1.5 text-primary"><UserPlus className="size-4" /> {tr('+ Create new client').replace(/^\+\s*/, '')}</span></SelectItem>
                  </SelectContent>
                </Select>
                {!inv.client && <p className="text-sm text-muted-foreground">{tr('Pick an existing client or create a new one.')}</p>}
              </div>
              {inv.client && (
                <div className="rounded-lg bg-muted/50 p-3 text-sm leading-relaxed">
                  <div className="font-semibold">{inv.client.name}</div>
                  {inv.client.contactName && <div>{inv.client.contactName}</div>}
                  {inv.client.address && <div>{inv.client.address}</div>}
                  {(inv.client.zip || inv.client.city) && <div>{[inv.client.zip, inv.client.city].filter(Boolean).join(' ')}</div>}
                  {inv.client.country && <div>{inv.client.country}</div>}
                  {inv.client.email && <div className="text-muted-foreground">{inv.client.email}</div>}
                  {inv.client.vatId && <div className="text-muted-foreground">{t.vatId}: {inv.client.vatId}</div>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t.description}</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              {inv.items.map((it) => (
                <div key={it.id} className="grid gap-2 rounded-lg border bg-muted/20 p-3">
                  <div className="flex items-start gap-2">
                    <AutoGrow className="flex-1" placeholder={tr('Item or service description')} value={it.description} onChange={(e) => updateItem(it.id, { description: e.target.value })} />
                    <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={tr('Remove line')} disabled={inv.items.length === 1} onClick={() => update({ items: inv.items.filter((x) => x.id !== it.id) })}><Trash2 /></Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.6fr)_80px_110px_100px_auto] sm:items-center">
                    <div className="col-span-2 sm:col-span-1"><PeriodPicker item={it} t={t} lang={inv.language} onChange={(patch) => updateItem(it.id, patch)} /></div>
                    <Input type="number" min="0" step="any" aria-label={t.quantity} title={t.quantity} className="text-right" value={it.quantity} onChange={(e) => updateItem(it.id, { quantity: e.target.value })} />
                    <Select value={it.unit} onValueChange={(u) => changeUnit(it, u)}>
                      <SelectTrigger aria-label={t.unit}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {UNITS.map((u) => <SelectItem key={u} value={u}>{unitLabel({ unit: u }, inv.language)}</SelectItem>)}
                        {!UNITS.includes(it.unit) && <SelectItem value={it.unit}>{unitLabel(it, inv.language) || '—'}</SelectItem>}
                      </SelectContent>
                    </Select>
                    <Input type="number" min="0" step="any" aria-label={t.rate} title={t.rate} className="text-right" value={it.rate} onChange={(e) => updateItem(it.id, { rate: e.target.value })} />
                    <div className="col-span-2 text-right font-semibold tabular-nums sm:col-span-1 sm:min-w-24">{m(lineAmount(it))}</div>
                  </div>
                </div>
              ))}
              <div><Button type="button" variant="outline" size="sm" onClick={() => update({ items: [...inv.items, newItem()] })}><Plus /> {tr('New line')}</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t.note}</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <Field label={t.paymentDetails}><Textarea rows={3} value={inv.bank || ''} placeholder={tr('Bank name, IBAN, SWIFT')} onChange={(e) => update({ bank: e.target.value })} /></Field>
              <Field label={t.note}><Textarea rows={3} value={inv.note} placeholder={tr('Thank-you note, terms, etc.')} onChange={(e) => update({ note: e.target.value })} /></Field>
              <Field label={tr('Default footer')}><Textarea rows={2} value={inv.footer} placeholder={tr('Footer (e.g. Email: you@example.com)')} onChange={(e) => update({ footer: e.target.value })} /></Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t.from}</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field className="sm:col-span-2" label={tr('Business name')}><Input value={inv.from.name} onChange={updateFrom('name')} /></Field>
              <Field className="sm:col-span-2" label={tr('Street address')}><Input value={inv.from.address} onChange={updateFrom('address')} /></Field>
              <Field label={tr('City')}><Input value={inv.from.city} onChange={updateFrom('city')} /></Field>
              <Field label={tr('Postal code')}><Input value={inv.from.zip} onChange={updateFrom('zip')} /></Field>
              <Field label={tr('Country')}><Input value={inv.from.country} onChange={updateFrom('country')} /></Field>
              <Field label={t.vatId}><Input value={inv.from.vatId} onChange={updateFrom('vatId')} /></Field>
              <div className="flex items-center gap-3 sm:col-span-2">
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={onLogo} />
                <div className="flex size-14 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                  {inv.logo ? <img src={inv.logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <ImagePlus className="size-5 text-muted-foreground" />}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>{inv.logo ? tr('Change') : tr('Upload logo')}</Button>
                {inv.logo && <Button type="button" variant="ghost" size="sm" onClick={() => update({ logo: '' })}><X /> {tr('Remove')}</Button>}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid min-w-0 content-start gap-5 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader><CardTitle>{t.invoice}</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <Field label={t.number}><Input value={inv.number} onChange={(e) => update({ number: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t.date}><Input type="date" value={inv.date} onChange={(e) => changeDate(e.target.value)} /></Field>
                <Field label={t.dueDate}>
                  {inv.terms === 'custom'
                    ? <Input type="date" value={inv.customDueDate} onChange={(e) => update({ customDueDate: e.target.value })} />
                    : <div className="flex h-9 items-center rounded-md bg-muted px-3 text-sm">{formatDate(dueDateFor(inv))}</div>}
                </Field>
              </div>
              <Field label={t.terms}>
                <Select value={inv.terms} onValueChange={(v) => update({ terms: v, customDueDate: v === 'custom' ? inv.customDueDate || dueDateFor(inv) : inv.customDueDate })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TERMS.map((x) => <SelectItem key={x.value} value={x.value}>{termOptionLabel(x.value, inv.language)}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label={t.poNumber}><Input value={inv.poNumber} placeholder={tr('Optional')} onChange={(e) => update({ poNumber: e.target.value })} /></Field>
              <Separator />
              <div className="grid grid-cols-2 gap-3">
                <Field label={tr('Status')}>
                  <Select value={inv.status} onValueChange={(v) => update({ status: v as Status })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{tr(cap(s))}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label={tr('Language')}>
                  <Select value={normLang(inv.language)} onValueChange={changeLanguage}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label={tr('Currency')}>
                  <div className="flex h-9 items-center rounded-md bg-muted px-3 text-sm" title={tr('Set on the client')}>{inv.currency}{inv.client ? '' : ' ' + tr('(pick a client)')}</div>
                </Field>
                <Field label={tr('Repeat')}>
                  <Select value={inv.repeat || 'none'} onValueChange={(v) => update({ repeat: v as 'none' | 'monthly' })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{tr('Never')}</SelectItem>
                      <SelectItem value="monthly">{tr('Every month')}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{tr('Style')}</CardTitle></CardHeader>
            <CardContent>
              <InvoiceStyleFields
                logo={state.profile.logo}
                themes={state.profile.themes}
                color={inv.color || state.profile.invoiceColor}
                style={inv.style || state.profile.invoiceStyle}
                signature={inv.signature || ''}
                onChange={(patch) => update(patch)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">{t.subtotal}</span><span className="tabular-nums">{m(T.subtotal)}</span></div>
              {inv.taxes.map((tx) => (
                <div className="flex items-center gap-1.5" key={tx.id}>
                  <Input className="h-8 min-w-0 flex-1" value={tx.name} placeholder={tr('Tax name')} onChange={(e) => updateTax(tx.id, { name: e.target.value })} />
                  <Input className="h-8 w-16 text-right" type="number" step="any" value={tx.rate} onChange={(e) => updateTax(tx.id, { rate: e.target.value })} />
                  <span className="text-muted-foreground">%</span>
                  <span className="w-20 text-right tabular-nums">{m(T.taxes.find((x) => x.id === tx.id)?.amount ?? 0)}</span>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={tr('Remove tax')} onClick={() => update({ taxes: inv.taxes.filter((x) => x.id !== tx.id) })}><X /></Button>
                </div>
              ))}
              <div className="flex flex-wrap gap-1.5">
                {state.profile.taxPresets.map((x) => (
                  <Button key={x.id} type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => update({ taxes: [...inv.taxes, { id: uid(), name: x.name, rate: x.rate }] })}><Plus /> {x.name} {x.rate}%</Button>
                ))}
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-primary" onClick={() => update({ taxes: [...inv.taxes, { id: uid(), name: 'VAT', rate: 17 }] })}><Plus /> {tr('+ Add tax').replace(/^\+\s*/, '')}</Button>
              </div>
              <Separator />
              <div className="flex justify-between text-base font-semibold"><span>{t.total}</span><span className="tabular-nums">{m(T.total)}</span></div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">{t.paid}</span>
                <Input className="h-8 w-32 text-right" type="number" min="0" step="any" value={inv.amountPaid} onChange={(e) => update({ amountPaid: e.target.value })} />
              </div>
              <div className="flex items-center justify-between rounded-lg bg-accent px-3 py-2.5 font-semibold text-accent-foreground">
                <span>{t.balance}</span><span className="tabular-nums">{m(T.balance)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Off-screen render for PDF export */}
      <div className="offscreen" aria-hidden="true">
        <InvoiceDocument ref={docRef} invoice={{ ...inv, color: inv.color || state.profile.invoiceColor, style: inv.style || state.profile.invoiceStyle }} />
      </div>

      <ClientDialog open={clientModal} title={tr('New client')} initial={null} onSave={createClient} onClose={() => setClientModal(false)} submitLabel={tr('Create & use client')} />
      <ConfirmDialog open={deleting} title={tr('Delete {number}?', { number: inv.number })} message={tr('This cannot be undone.')} onCancel={() => setDeleting(false)} onConfirm={remove} />
    </div>
  );
}
