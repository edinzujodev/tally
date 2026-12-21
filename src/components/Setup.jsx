import { useState } from 'react';
import { translate } from '../lib/ui.js';
import { normLang } from '../lib/i18n.js';

// Shown once, the first time Tally runs (and when the user asks to change it).
export default function Setup({ onChoose }) {
  const lang = normLang(navigator.language);
  const tr = (text) => translate(lang, text);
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

  return (
    <div className="setup">
      <h1>{tr('Welcome to Tally')}</h1>
      <p className="muted">{tr('Where should Tally keep your data?')}</p>
      <div className="setup-options">
        <button className="setup-option" onClick={useDatabase} disabled={busy}>
          <strong>{tr('Database on this computer')}</strong>
          <span>{tr('Saved in a SQLite file (data/tally.db) with automatic daily backups. Needs the Tally program running. Best for everyday use.')}</span>
        </button>
        <button className="setup-option" onClick={() => onChoose('browser')}>
          <strong>{tr('This browser only')}</strong>
          <span>{tr('Saved inside this browser. Nothing to install, but clearing browser data deletes it. Download backups from Configuration.')}</span>
        </button>
      </div>
      {error && <p className="setup-error" role="alert">{error}</p>}
      <p className="muted small">{tr('You can change this later in Configuration.')}</p>
    </div>
  );
}
