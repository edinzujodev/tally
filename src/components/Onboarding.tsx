import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import Logo from '@/components/Logo';
import StepIndicator from '@/components/StepIndicator';
import {
  BusinessFields, InvoiceDefaultFields, LanguageFields, NumberingFields, PaymentFields, StyleFields, TaxFields,
} from '@/components/ProfileSections';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Toaster } from '@/components/ui/sonner';
import { useStore } from '@/lib/store';
import { useTr } from '@/lib/ui';
import type { Profile } from '@/lib/types';

interface Step {
  label: string;
  title: string;
  text: string;
  render: (p: Profile, change: (patch: Partial<Profile>) => void, tr: (text: string) => string) => ReactNode;
}

const STEPS: Step[] = [
  { label: 'Language', title: 'Pick your language', text: 'The language of the app. Invoices have their own language, you choose it in a later step.', render: (p, change) => <LanguageFields p={p} change={change} /> },
  { label: 'Business', title: 'Tell us about your business', text: 'This is printed at the top of every invoice. You can leave out anything you do not need.', render: (p, change) => <BusinessFields p={p} change={change} /> },
  { label: 'Payment', title: 'How do clients pay you?', text: 'Shown on every invoice, for example your bank name, IBAN and SWIFT.', render: (p, change) => <PaymentFields p={p} change={change} /> },
  { label: 'Invoices', title: 'Defaults for new invoices', text: 'Every new invoice starts with these. You can change them on each invoice.', render: (p, change) => <InvoiceDefaultFields p={p} change={change} /> },
  { label: 'Numbers & tax', title: 'Invoice numbers and taxes', text: 'How invoices are numbered, and the taxes you charge often.', render: (p, change, tr) => (
    <div className="grid gap-6">
      <NumberingFields p={p} change={change} />
      <div className="grid gap-2 border-t pt-5">
        <h2 className="text-sm font-medium">{tr('Tax presets')}</h2>
        <TaxFields p={p} change={change} />
      </div>
    </div>
  ) },
  { label: 'Look', title: 'Choose how invoices look', text: 'Pick a layout, a colour and, if you like, add your signature.', render: (p, change) => <StyleFields p={p} change={change} /> },
];

// The setup guide shown once, until it is finished or skipped.
export default function Onboarding() {
  const { state, dispatch } = useStore();
  const tr = useTr();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(() => structuredClone(state.profile));

  const change = (patch: Partial<Profile>) => {
    setP((x) => ({ ...x, ...patch }));
    // The language of the app changes right away, so the next steps are already in it.
    if (patch.uiLanguage) dispatch({ type: 'profile/update', patch: { uiLanguage: patch.uiLanguage } });
  };

  // The storage choice was step 1 of the guide, unless this build keeps data in the browser only.
  const offset = import.meta.env.VITE_STORAGE === 'browser' ? 0 : 1;
  const labels = [...(offset ? [tr('Storage')] : []), ...STEPS.map((s) => tr(s.label))];
  const last = step === STEPS.length - 1;
  const s = STEPS[step];

  const finish = () => dispatch({ type: 'profile/update', patch: { ...p, onboarded: true } });
  const skip = () => dispatch({ type: 'profile/update', patch: { onboarded: true } });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={32} />
            <span className="text-lg font-semibold">Tally</span>
          </div>
          <Button variant="ghost" size="sm" onClick={skip}>{tr('Skip setup')}</Button>
        </div>

        <StepIndicator steps={labels} current={step + offset} />

        <Card className="mt-6">
          <CardContent className="grid gap-5 pt-6">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{tr('Step {n} of {total}', { n: step + 1 + offset, total: labels.length })}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{tr(s.title)}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{tr(s.text)}</p>
            </div>
            {s.render(p, change, tr)}
          </CardContent>
        </Card>

        <div className="mt-6 flex items-center justify-between">
          <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}><ArrowLeft /> {tr('Back')}</Button>
          {last
            ? <Button onClick={finish}><Check /> {tr('Finish setup')}</Button>
            : <Button onClick={() => setStep(step + 1)}>{tr('Next')} <ArrowRight /></Button>}
        </div>
      </div>
      <Toaster />
    </div>
  );
}
