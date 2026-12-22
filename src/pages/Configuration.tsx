import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Database, Download, Plus, Save, Trash2, Upload } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import Field from '@/components/Field';
import InvoiceStyleFields from '@/components/InvoiceStyleFields';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { resetStorageChoice, uid, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currencyOptions, LANGUAGES, todayISO } from '@/lib/invoice';
import { downloadFile, exportJson, invoicesCsv, parseBackup } from '@/lib/data';
import { formatNumber } from '@/lib/numbering';
import { hydrate } from '@/lib/state';
import type { AppData, LangCode, Profile } from '@/lib/types';

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

export default function Configuration() {
  const { state, dispatch, mode } = useStore();
  const tr = useTr();
  const [p, setP] = useState<Profile>(() => structuredClone(state.profile));
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [switching, setSwitching] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const change = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ [k]: e.target.value } as Partial<Profile>);
  const setNumbering = (patch: Partial<Profile['numbering']>) => change({ numbering: { ...p.numbering, ...patch } });
  const setPreset = (id: string, patch: { name?: string; rate?: string }) =>
    change({ taxPresets: p.taxPresets.map((x) => (x.id === id ? { ...x, ...patch } : x)) });

  // The interface language applies straight away, without waiting for Save.
  const setUiLanguage = (v: string) => {
    change({ uiLanguage: v as LangCode });
    dispatch({ type: 'profile/update', patch: { uiLanguage: v as LangCode } });
  };

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { toast.error(tr('Please choose an image under 1.5 MB.')); return; }
    const reader = new FileReader();
    reader.onload = () => change({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    dispatch({ type: 'profile/update', patch: p });
    toast.success(tr('Saved'));
  };

  const exportBackup = () => downloadFile(`tally-backup-${todayISO()}.json`, exportJson(state), 'application/json');
  const exportCsv = () => downloadFile(`tally-invoices-${todayISO()}.csv`, '\ufeff' + invoicesCsv(state.invoices), 'text/csv;charset=utf-8');

  const chooseImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = parseBackup(await file.text());
    if ('error' in result) { toast.error(tr(result.error)); return; }
    setPendingImport(result.data);
  };

  const applyImport = () => {
    if (!pendingImport) return;
    dispatch({ type: 'data/import', data: pendingImport });
    setP(structuredClone(hydrate(pendingImport).profile));
    setPendingImport(null);
    toast.success(tr('Saved'));
  };

  const year = String(new Date().getFullYear());

  return (
    <form onSubmit={save}>
      <PageHeader title={tr('Configuration')} description={tr('Defaults used for every new invoice.')}>
        <Button type="submit"><Save /> {tr('Save configuration')}</Button>
      </PageHeader>

      <div className="grid gap-5">
        <Section title={tr('Interface language')}>
          <Field label={tr('Language of the app')}>
            <Select value={p.uiLanguage} onValueChange={setUiLanguage}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </Section>

        <Section title={tr('Business details')}>
          <div className="flex items-center gap-4 sm:col-span-2">
            <div className="flex size-20 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
              {p.logo ? <img src={p.logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="px-2 text-center text-xs text-muted-foreground">{tr('No logo set')}</span>}
            </div>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={onLogo} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => logoRef.current?.click()}><Upload /> {p.logo ? tr('Change') : tr('Upload logo')}</Button>
              {p.logo && <Button type="button" variant="ghost" size="sm" onClick={() => change({ logo: '' })}>{tr('Remove')}</Button>}
            </div>
          </div>
          <Field className="sm:col-span-2" label={tr('Business name')}><Input value={p.name} onChange={set('name')} /></Field>
          <Field className="sm:col-span-2" label={tr('Street address')}><Input value={p.address} onChange={set('address')} /></Field>
          <Field label={tr('City')}><Input value={p.city} onChange={set('city')} /></Field>
          <Field label={tr('Postal code')}><Input value={p.zip} onChange={set('zip')} /></Field>
          <Field label={tr('Country')}><Input value={p.country} onChange={set('country')} /></Field>
          <Field label={tr('VAT ID')}><Input value={p.vatId} onChange={set('vatId')} /></Field>
          <Field className="sm:col-span-2" label={tr('Email')}><Input type="email" value={p.email} onChange={set('email')} /></Field>
          <Field className="sm:col-span-2" label={tr('Payment details (bank account, IBAN)')}>
            <Textarea rows={3} value={p.bankDetails} onChange={set('bankDetails')} placeholder={tr('Shown on every invoice, e.g. bank name, IBAN, SWIFT')} />
          </Field>
        </Section>

        <Section title={tr('Invoice defaults')}>
          <Field label={tr('Invoice language')}>
            <Select value={p.defaultLanguage} onValueChange={(v) => change({ defaultLanguage: v as LangCode })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label={tr('Currency')}>
            <Select value={p.defaultCurrency} onValueChange={(v) => change({ defaultCurrency: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{currencyOptions(p.defaultCurrency).map((c) => <SelectItem key={c.code} value={c.code}>{c.name} - {c.code}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {LANGUAGES.map((l) => (
            <Field key={l.code} className="sm:col-span-2" label={tr('Default note ({language})', { language: l.name })}>
              <Textarea rows={2} value={p.defaultNotes[l.code] || ''} onChange={(e) => change({ defaultNotes: { ...p.defaultNotes, [l.code]: e.target.value } })} placeholder={tr('Payment details, thank-you note, etc.')} />
            </Field>
          ))}
          <Field className="sm:col-span-2" label={tr('Default footer')}><Textarea rows={2} value={p.defaultFooter} onChange={set('defaultFooter')} /></Field>
        </Section>

        <Section title={tr('Invoice style')} description={tr('Colour, layout and signature for new invoices. You can change them on each invoice too.')}>
          <InvoiceStyleFields color={p.invoiceColor} style={p.invoiceStyle} signature={p.signature} onChange={(patch) => change({ ...(patch.color !== undefined && { invoiceColor: patch.color }), ...(patch.style !== undefined && { invoiceStyle: patch.style }), ...(patch.signature !== undefined && { signature: patch.signature }) })} />
        </Section>

        <Section title={tr('Invoice numbers')}>
          <Field label={tr('Prefix')}><Input value={p.numbering.prefix} onChange={(e) => setNumbering({ prefix: e.target.value })} /></Field>
          <Field label={tr('Digits')}><Input type="number" min={1} max={8} value={p.numbering.digits} onChange={(e) => setNumbering({ digits: Number(e.target.value) })} /></Field>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox id="include-year" checked={p.numbering.includeYear} onCheckedChange={(v) => setNumbering({ includeYear: v === true })} />
            <Label htmlFor="include-year" className="font-normal">{tr('Include the year and start again at 1 every year')}</Label>
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {tr('Next numbers look like')} <b className="text-foreground">{formatNumber(1, p.numbering, year)}</b>, <b className="text-foreground">{formatNumber(2, p.numbering, year)}</b>
          </p>
        </Section>

        <Section title={tr('Tax presets')} description={tr('Add the taxes you charge often, such as VAT. They become one-click buttons on the invoice.')}>
          <div className="grid gap-2 sm:col-span-2">
            {p.taxPresets.map((x) => (
              <div className="flex items-center gap-2" key={x.id}>
                <Input className="max-w-56" value={x.name} placeholder={tr('Tax name')} onChange={(e) => setPreset(x.id, { name: e.target.value })} />
                <Input className="w-24" type="number" step="any" min="0" value={x.rate} onChange={(e) => setPreset(x.id, { rate: e.target.value })} />
                <span className="text-muted-foreground">%</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={tr('Remove')} onClick={() => change({ taxPresets: p.taxPresets.filter((y) => y.id !== x.id) })}><Trash2 /></Button>
              </div>
            ))}
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => change({ taxPresets: [...p.taxPresets, { id: uid(), name: 'PDV', rate: 17 }] })}><Plus /> {tr('Add tax preset')}</Button>
            </div>
          </div>
        </Section>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tr('Your data')}</CardTitle>
            <CardDescription>
              {mode === 'server'
                ? tr('Your data is saved in the database on this computer. A copy is also kept automatically once a day in data/backups (the last 14 days).')
                : tr('Your data is saved in this browser only. Download a backup now and then.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex items-center gap-2 text-sm">
              <Database className="size-4 text-muted-foreground" />
              <b className="font-medium">{tr('Where your data is kept')}:</b>
              {mode === 'server' ? tr('Database on this computer (SQLite)') : tr('This browser only')}
            </div>
            <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={chooseImport} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={exportBackup}><Download /> {tr('Download backup (JSON)')}</Button>
              <Button type="button" variant="outline" onClick={() => importRef.current?.click()}><Upload /> {tr('Restore from backup…')}</Button>
              <Button type="button" variant="outline" onClick={exportCsv} disabled={state.invoices.length === 0}><Download /> {tr('Export invoices (CSV)')}</Button>
              {import.meta.env.VITE_STORAGE !== 'browser' && <Button type="button" variant="ghost" onClick={() => setSwitching(true)}>{tr('Change…')}</Button>}
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title={tr('Restore from backup…')}
        message={tr('Replace all current data with this backup ({clients} clients, {invoices} invoices)? This cannot be undone.', { clients: pendingImport?.clients.length ?? 0, invoices: pendingImport?.invoices.length ?? 0 })}
        confirmLabel={tr('Restore')}
        onCancel={() => setPendingImport(null)}
        onConfirm={applyImport}
      />
      <ConfirmDialog
        open={switching}
        title={tr('Change…')}
        message={tr('Download a backup first. Your data is not moved automatically: after switching, restore the backup here.')}
        confirmLabel={tr('Change…')}
        onCancel={() => setSwitching(false)}
        onConfirm={resetStorageChoice}
      />
    </form>
  );
}
