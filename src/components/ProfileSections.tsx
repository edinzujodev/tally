import { useRef } from 'react';
import { toast } from 'sonner';
import { Palette, Plus, Trash2, Upload } from 'lucide-react';
import Field from '@/components/Field';
import InvoiceStyleFields from '@/components/InvoiceStyleFields';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { uid } from '@/lib/id';
import { useTr } from '@/lib/ui';
import { logoColor } from '@/lib/logo-color';
import { currencyOptions, LANGUAGES } from '@/lib/invoice';
import { formatNumber } from '@/lib/numbering';
import type { LangCode, Profile } from '@/lib/types';

// The groups of settings, shared by the Configuration page and the first-run setup guide.
// Each one renders a two-column grid of fields and edits a draft Profile through `change`.
export interface SectionProps {
  p: Profile;
  change: (patch: Partial<Profile>) => void;
}

const GRID = 'grid gap-4 sm:grid-cols-2';

function useText({ change }: SectionProps) {
  return (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ [k]: e.target.value } as Partial<Profile>);
}

export function LanguageFields({ p, change }: SectionProps) {
  const tr = useTr();
  return (
    <div className={GRID}>
      <Field label={tr('Language of the app')}>
        <Select value={p.uiLanguage} onValueChange={(v) => change({ uiLanguage: v as LangCode })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
    </div>
  );
}

export function BusinessFields({ p, change }: SectionProps) {
  const tr = useTr();
  const set = useText({ p, change });
  const logoRef = useRef<HTMLInputElement>(null);

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { toast.error(tr('Please choose an image under 1.5 MB.')); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      const logo = String(reader.result);
      // The invoice theme follows the logo's colour; it can be changed afterwards in Appearance.
      const color = await logoColor(logo);
      change({ logo, ...(color && { invoiceColor: color }) });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className={GRID}>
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
    </div>
  );
}

export function PaymentFields({ p, change }: SectionProps) {
  const tr = useTr();
  const set = useText({ p, change });
  return (
    <div className={GRID}>
      <Field className="sm:col-span-2" label={tr('Payment details (bank account, IBAN)')}>
        <Textarea rows={4} value={p.bankDetails} onChange={set('bankDetails')} placeholder={tr('Shown on every invoice, e.g. bank name, IBAN, SWIFT')} />
      </Field>
    </div>
  );
}

export function InvoiceDefaultFields({ p, change }: SectionProps) {
  const tr = useTr();
  const set = useText({ p, change });
  return (
    <div className={GRID}>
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
    </div>
  );
}

export function StyleFields({ p, change }: SectionProps) {
  const tr = useTr();
  // Saves a theme named after the business, using the logo's main colour, and selects it.
  const addLogoTheme = async () => {
    const color = await logoColor(p.logo);
    if (!color) { toast.error(tr('Could not find a colour in the logo.')); return; }
    const name = p.name.trim() || tr('My logo');
    const existing = p.themes.find((t) => t.color.toLowerCase() === color);
    const themes = existing ? p.themes : [...p.themes, { id: uid(), name, color }];
    change({ themes, invoiceColor: color });
    toast.success(existing ? tr('Theme "{name}" is already saved. Selected.', { name: existing.name }) : tr('Theme "{name}" added and selected.', { name }));
  };
  return (
    <div className="grid gap-4">
      {p.logo && (
        <div className="flex items-center gap-3">
          <img src={p.logo} alt="" className="h-8 max-w-24 rounded-sm object-contain" />
          <Button type="button" variant="outline" size="sm" onClick={addLogoTheme}><Palette /> {tr("Use my logo's colour")}</Button>
        </div>
      )}
      <InvoiceStyleFields
        logo={p.logo}
        themes={p.themes}
        onRemoveTheme={(id) => change({ themes: p.themes.filter((t) => t.id !== id) })}
        color={p.invoiceColor}
        style={p.invoiceStyle}
        signature={p.signature}
        onChange={(patch) => change({ ...(patch.color !== undefined && { invoiceColor: patch.color }), ...(patch.style !== undefined && { invoiceStyle: patch.style }), ...(patch.signature !== undefined && { signature: patch.signature }) })}
      />
    </div>
  );
}

export function NumberingFields({ p, change }: SectionProps) {
  const tr = useTr();
  const setNumbering = (patch: Partial<Profile['numbering']>) => change({ numbering: { ...p.numbering, ...patch } });
  const year = String(new Date().getFullYear());
  return (
    <div className={GRID}>
      <Field label={tr('Prefix')}><Input value={p.numbering.prefix} onChange={(e) => setNumbering({ prefix: e.target.value })} /></Field>
      <Field label={tr('Digits')}><Input type="number" min={1} max={8} value={p.numbering.digits} onChange={(e) => setNumbering({ digits: Number(e.target.value) })} /></Field>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Checkbox id="include-year" checked={p.numbering.includeYear} onCheckedChange={(v) => setNumbering({ includeYear: v === true })} />
        <Label htmlFor="include-year" className="font-normal">{tr('Include the year and start again at 1 every year')}</Label>
      </div>
      <p className="text-sm text-muted-foreground sm:col-span-2">
        {tr('Next numbers look like')} <b className="text-foreground">{formatNumber(1, p.numbering, year)}</b>, <b className="text-foreground">{formatNumber(2, p.numbering, year)}</b>
      </p>
    </div>
  );
}

export function TaxFields({ p, change }: SectionProps) {
  const tr = useTr();
  const setPreset = (id: string, patch: { name?: string; rate?: string }) =>
    change({ taxPresets: p.taxPresets.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  return (
    <div className="grid gap-2">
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
  );
}
