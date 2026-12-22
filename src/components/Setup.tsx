import { useState } from 'react';
import { Database, Globe } from 'lucide-react';
import { translate } from '@/lib/ui';
import { normLang } from '@/lib/i18n';
import type { StorageMode } from '@/lib/types';
import Logo from './Logo';

// Shown once, the first time Tally runs (and when the user asks to change it).
export default function Setup({ onChoose }: { onChoose: (mode: StorageMode) => void }) {
  const lang = normLang(navigator.language);
  const tr = (text: string, vars?: Record<string, string | number>) => translate(lang, text, vars);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const useDatabase = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error();
      onChoose('server');
    } catch {
      setError(tr('The Tally server is not running. Start it (npm start, or the tally-server program) and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const options = [
    { icon: Database, title: 'Database on this computer', text: 'Saved in a SQLite file (data/tally.db) with automatic daily backups. Needs the Tally program running. Best for everyday use.', onClick: useDatabase, disabled: busy },
    { icon: Globe, title: 'This browser only', text: 'Saved inside this browser. Nothing to install, but clearing browser data deletes it. Download backups from Configuration.', onClick: () => onChoose('browser'), disabled: false },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-5 py-10">
      <div className="mb-8 flex items-center gap-3">
        <Logo size={36} />
        <span className="text-xl font-semibold">Tally</span>
      </div>
      <p className="mb-1 text-xs font-medium text-muted-foreground">{tr('Step {n} of {total}', { n: 1, total: 7 })}</p>
      <h1 className="text-3xl font-semibold tracking-tight">{tr('Welcome to Tally')}</h1>
      <p className="mt-2 text-muted-foreground">{tr('Where should Tally keep your data?')}</p>
      <div className="mt-6 grid gap-3">
        {options.map(({ icon: Icon, title, text, onClick, disabled }) => (
          <button
            key={title}
            onClick={onClick}
            disabled={disabled}
            className="group flex items-start gap-4 rounded-xl border bg-card p-5 text-left shadow-xs transition hover:border-primary hover:shadow-md disabled:opacity-60"
          >
            <span className="mt-0.5 rounded-lg bg-accent p-2.5 text-primary"><Icon className="size-5" /></span>
            <span className="grid gap-1">
              <strong className="text-[15px]">{tr(title)}</strong>
              <span className="text-[13px] leading-relaxed text-muted-foreground">{tr(text)}</span>
            </span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      <p className="mt-6 text-xs text-muted-foreground">{tr('You can change this later in Configuration.')}</p>
    </div>
  );
}
