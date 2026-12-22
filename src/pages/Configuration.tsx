import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Building2, Database, Download, FileText, Palette, RotateCcw, Save, Upload, type LucideIcon } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import ConfirmDialog from '@/components/ConfirmDialog';
import {
  BusinessFields, InvoiceDefaultFields, LanguageFields, NumberingFields, PaymentFields, StyleFields, TaxFields,
} from '@/components/ProfileSections';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { resetStorageChoice, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { todayISO } from '@/lib/invoice';
import { downloadFile, exportJson, invoicesCsv, parseBackup } from '@/lib/data';
import { hydrate } from '@/lib/state';
import { cn } from '@/lib/utils';
import type { AppData, Profile } from '@/lib/types';

type Tab = 'business' | 'invoices' | 'appearance' | 'data';

const TABS: { id: Tab; label: string; hint: string; icon: LucideIcon }[] = [
  { id: 'business', label: 'Business', hint: 'Who you are and how to pay you', icon: Building2 },
  { id: 'invoices', label: 'Invoices', hint: 'Language, numbers, notes and taxes', icon: FileText },
  { id: 'appearance', label: 'Appearance', hint: 'App language, colour, layout, signature', icon: Palette },
  { id: 'data', label: 'Your data', hint: 'Backups, export and storage', icon: Database },
];

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function Configuration() {
  const { state, dispatch, mode } = useStore();
  const tr = useTr();
  const [tab, setTab] = useState<Tab>('business');
  const [p, setP] = useState<Profile>(() => structuredClone(state.profile));
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [switching, setSwitching] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const dirty = JSON.stringify(p) !== JSON.stringify(state.profile);

  const change = (patch: Partial<Profile>) => {
    setP((x) => ({ ...x, ...patch }));
    // The interface language applies straight away, without waiting for Save.
    if (patch.uiLanguage) dispatch({ type: 'profile/update', patch: { uiLanguage: patch.uiLanguage } });
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    dispatch({ type: 'profile/update', patch: p });
    toast.success(tr('Saved'));
  };

  const discard = () => setP(structuredClone(state.profile));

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

  const active = TABS.find((t) => t.id === tab)!;

  return (
    <form onSubmit={save} className="pb-20">
      <PageHeader title={tr('Configuration')} description={tr('Defaults used for every new invoice.')} />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={tr('Configuration')}>
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={id === tab ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground',
                id === tab && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <Icon className="size-[18px]" />
              {tr(label)}
            </button>
          ))}
        </nav>

        <div className="grid min-w-0 gap-5">
          <p className="text-sm text-muted-foreground">{tr(active.hint)}</p>

          {tab === 'business' && (
            <>
              <Section title={tr('Business details')} description={tr('Printed at the top of every invoice.')}>
                <BusinessFields p={p} change={change} />
              </Section>
              <Section title={tr('Payment details')} description={tr('Shown on every invoice so clients know where to pay.')}>
                <PaymentFields p={p} change={change} />
              </Section>
            </>
          )}

          {tab === 'invoices' && (
            <>
              <Section title={tr('Invoice defaults')} description={tr('Starting values for each new invoice.')}>
                <InvoiceDefaultFields p={p} change={change} />
              </Section>
              <Section title={tr('Invoice numbers')}>
                <NumberingFields p={p} change={change} />
              </Section>
              <Section title={tr('Tax presets')} description={tr('Add the taxes you charge often, such as VAT. They become one-click buttons on the invoice.')}>
                <TaxFields p={p} change={change} />
              </Section>
            </>
          )}

          {tab === 'appearance' && (
            <>
              <Section title={tr('Interface language')} description={tr('Applies right away.')}>
                <LanguageFields p={p} change={change} />
              </Section>
              <Section title={tr('Invoice style')} description={tr('Colour, layout and signature for new invoices. You can change them on each invoice too.')}>
                <StyleFields p={p} change={change} />
              </Section>
            </>
          )}

          {tab === 'data' && (
            <Section
              title={tr('Your data')}
              description={mode === 'server'
                ? tr('Your data is saved in the database on this computer. A copy is also kept automatically once a day in data/backups (the last 14 days).')
                : tr('Your data is saved in this browser only. Download a backup now and then.')}
            >
              <div className="grid gap-4">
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
                <div className="border-t pt-4">
                  <Button type="button" variant="ghost" size="sm" onClick={() => dispatch({ type: 'profile/update', patch: { onboarded: false } })}>
                    <RotateCcw /> {tr('Run the setup guide again')}
                  </Button>
                </div>
              </div>
            </Section>
          )}
        </div>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:left-[240px]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8">
            <span className="text-sm text-muted-foreground">{tr('You have unsaved changes.')}</span>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={discard}>{tr('Discard')}</Button>
              <Button type="submit"><Save /> {tr('Save configuration')}</Button>
            </div>
          </div>
        </div>
      )}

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
