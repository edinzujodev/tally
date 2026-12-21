import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Setup from '../components/Setup.jsx';
import { hydrate, initialState, nextInvoiceNumber, reducer, uid } from './state.js';

// The public demo is built with VITE_STORAGE=browser and always keeps data in the visitor's browser.
// Everywhere else the user picks on first run: the database on this computer ("server") or this browser.
const BUILT_FOR_BROWSER = import.meta.env.VITE_STORAGE === 'browser';
const CHOICE_KEY = 'tally:storage';

// Browser storage key (also where data lived before the database); read once to migrate it, and kept as a backup.
const STORAGE_KEY = 'invoicly2:data:v1';

export { uid, nextInvoiceNumber };

function readBrowserData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? hydrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

async function fetchSaved(mode) {
  if (mode === 'browser') return { revision: 0, state: readBrowserData() || initialState, upload: false };
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  const { revision, data } = await res.json();
  if (data) return { revision, state: hydrate(data), upload: false };
  const old = readBrowserData();
  return { revision, state: old || initialState, upload: Boolean(old) };
}

const StoreContext = createContext(null);

function readChoice() {
  if (BUILT_FOR_BROWSER) return 'browser';
  const c = localStorage.getItem(CHOICE_KEY);
  return c === 'server' || c === 'browser' ? c : null;
}

// Forget the choice, so the setup screen shows again on the next load.
export function resetStorageChoice() {
  localStorage.removeItem(CHOICE_KEY);
  window.location.assign('/');
}

// Loads from the chosen storage before showing the app, so empty data can never overwrite saved data.
export function StoreProvider({ children }) {
  const [mode, setMode] = useState(readChoice);
  const [probing, setProbing] = useState(() => readChoice() === null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');

  // First run on a computer that already has a database with data: use it without asking.
  useEffect(() => {
    if (mode) return;
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => { if (body?.data) choose('server'); })
      .catch(() => {})
      .finally(() => setProbing(false));
  }, []);

  useEffect(() => {
    if (!mode) return;
    fetchSaved(mode).then(setSaved, (e) => setError(e.message));
  }, [mode]);

  const choose = (m) => {
    if (!BUILT_FOR_BROWSER) localStorage.setItem(CHOICE_KEY, m);
    setMode(m);
  };

  if (!mode) return probing ? <p className="db-message">Loading…</p> : <Setup onChoose={choose} />;
  if (error) {
    return (
      <div className="db-message">
        <p>Could not open the database ({error}). Start Tally with “npm start” (or run the tally-server program) and reload.</p>
        {!BUILT_FOR_BROWSER && <button className="btn" onClick={resetStorageChoice}>Choose where to keep my data again</button>}
      </div>
    );
  }
  if (!saved) return <p className="db-message">Loading…</p>;
  return <LoadedStore saved={saved} mode={mode}>{children}</LoadedStore>;
}

// Saves one request at a time; changes made meanwhile are sent together in the next one.
function useDatabaseSync(state, saved, mode) {
  const [failed, setFailed] = useState(false);
  const sync = useRef({ revision: saved.revision, seen: saved.upload ? null : saved.state, pending: null, busy: false });

  const flush = async () => {
    const q = sync.current;
    if (q.busy) return;
    q.busy = true;
    while (q.pending) {
      const data = q.pending;
      q.pending = null;
      try {
        const res = await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision: q.revision, data }),
        });
        if (res.status === 409) {
          alert('The data was changed in another tab. This page will reload; please redo your last change.');
          window.location.reload();
          return;
        }
        if (!res.ok) throw new Error(`Server answered ${res.status}`);
        q.revision = (await res.json()).revision;
        setFailed(false);
      } catch (e) {
        console.warn('Could not save data', e);
        setFailed(true);
        q.pending ||= data;
        setTimeout(flush, 3000);
        break;
      }
    }
    q.busy = false;
  };

  useEffect(() => {
    const q = sync.current;
    if (q.seen === state) return;
    q.seen = state;
    if (mode === 'browser') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        setFailed(false);
      } catch (e) {
        console.warn('Could not save data', e);
        setFailed(true);
      }
      return;
    }
    q.pending = state;
    flush();
  }, [state]);

  useEffect(() => {
    const warn = (e) => { if (sync.current.busy || sync.current.pending) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  return failed;
}

function LoadedStore({ saved, mode, children }) {
  const [state, dispatch] = useReducer(reducer, saved.state);
  const failed = useDatabaseSync(state, saved, mode);
  const value = useMemo(() => ({ state, dispatch, mode }), [state, mode]);
  return (
    <StoreContext.Provider value={value}>
      {children}
      {failed && <div className="db-error" role="alert">{mode === 'browser' ? 'Could not save in this browser (storage is full or blocked).' : 'Changes are not saved yet. Check that the Tally server is running.'}</div>}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
