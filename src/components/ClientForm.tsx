import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import Field from '@/components/Field';
import { uid, useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import { currencyOptions } from '@/lib/invoice';
import type { Client } from '@/lib/types';

export const emptyClient = (): Client => ({
  id: uid(), name: '', contactName: '', email: '', phone: '', address: '', city: '', zip: '', country: '',
  vatId: '', hourlyRate: '', currency: '', notes: '', archived: false, createdAt: Date.now(),
});

function ClientFields({ initial, onSave, onCancel, submitLabel }: {
  initial: Client | null;
  onSave: (c: Client) => void;
  onCancel: () => void;
  submitLabel?: string;
}) {
  const { state } = useStore();
  const tr = useTr();
  const defCur = state.profile.defaultCurrency || 'BAM';
  const [c, setC] = useState<Client>(() => ({ ...(initial || emptyClient()), currency: initial?.currency || defCur }));
  const set = (k: keyof Client) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setC({ ...c, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!c.name.trim()) return;
    onSave({ ...c, name: c.name.trim() });
  };
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <Field className="sm:col-span-2" label={tr('Company / client name *')}><Input autoFocus required value={c.name} onChange={set('name')} placeholder="Acme d.o.o." /></Field>
      <Field label={tr('Contact person')}><Input value={c.contactName} onChange={set('contactName')} /></Field>
      <Field label={tr('Email')}><Input type="email" value={c.email} onChange={set('email')} /></Field>
      <Field label={tr('Phone')}><Input value={c.phone} onChange={set('phone')} /></Field>
      <Field label={tr('VAT ID')}><Input value={c.vatId} onChange={set('vatId')} /></Field>
      <Field className="sm:col-span-2" label={tr('Street address')}><Input value={c.address} onChange={set('address')} /></Field>
      <Field label={tr('City')}><Input value={c.city} onChange={set('city')} /></Field>
      <Field label={tr('Postal code')}><Input value={c.zip} onChange={set('zip')} /></Field>
      <Field label={tr('Country')}><Input value={c.country} onChange={set('country')} /></Field>
      <Field label={tr('Hourly rate')}><Input type="number" min="0" step="any" value={c.hourlyRate ?? ''} onChange={set('hourlyRate')} placeholder="0.00" /></Field>
      <Field label={tr('Currency')}>
        <Select value={c.currency} onValueChange={(v) => setC({ ...c, currency: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {currencyOptions(c.currency).map((cur) => <SelectItem key={cur.code} value={cur.code}>{cur.code} · {cur.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field className="sm:col-span-2" label={tr('Notes')}><Textarea rows={2} value={c.notes} onChange={set('notes')} /></Field>
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel}>{tr('Cancel')}</Button>
        <Button type="submit">{submitLabel || tr('Save client')}</Button>
      </DialogFooter>
    </form>
  );
}

// The "add / edit client" popup. The form inside is rebuilt every time it opens.
export default function ClientDialog({ open, title, initial, onSave, onClose, submitLabel }: {
  open: boolean;
  title: string;
  initial: Client | null;
  onSave: (c: Client) => void;
  onClose: () => void;
  submitLabel?: string;
}) {
  const tr = useTr();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl" closeLabel={tr('Close')}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        {open && <ClientFields initial={initial} onSave={onSave} onCancel={onClose} submitLabel={submitLabel} />}
      </DialogContent>
    </Dialog>
  );
}
