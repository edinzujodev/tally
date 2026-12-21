import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { hydrate, initialState, nextInvoiceNumber, reducer, uid } from './state.js';

// "server": data lives in the local SQLite database (default).
// "browser": public demo build, data lives only in each visitor's own browser.
export const STORAGE_MODE = import.meta.env.VITE_STORAGE === 'browser' ? 'browser' : 'server';

// Browser storage key (public demo, and where data lived before the database); read once to migrate it, and kept as a backup.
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

async function fetchSaved() {
  if (STORAGE_MODE === 'browser') return { revision: 0, state: readBrowserData() || initialState, upload: false };
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  const { revision, data } = await res.json();
  if (data) return { revision, state: hydrate(data), upload: false };
  const old = readBrowserData();
  return { revision, state: old || initialState, upload: Boolean(old) };
}

const StoreContext = createContext(null);

// Loads from the database before showing the app, so empty data can never overwrite saved data.
export function StoreProvider({ children }) {
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchSaved().then(setSaved, (e) => setError(e.message));
  }, []);
  if (error) return <p className="db-message">Could not open the database ({error}). Start Tally with “npm start” (or “npm run dev”) and reload.</p>;
  if (!saved) return <p className="db-message">Loading…</p>;
  return <LoadedStore saved={saved}>{children}</LoadedStore>;
}

// Saves one request at a time; changes made meanwhile are sent together in the next one.
function useDatabaseSync(state, saved) {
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
    if (STORAGE_MODE === 'browser') {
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

function LoadedStore({ saved, children }) {
  const [state, dispatch] = useReducer(reducer, saved.state);
  const failed = useDatabaseSync(state, saved);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return (
    <StoreContext.Provider value={value}>
      {children}
      {failed && <div className="db-error" role="alert">{STORAGE_MODE === 'browser' ? 'Could not save in this browser (storage is full or blocked).' : 'Changes are not saved yet. Check that the Tally server is running.'}</div>}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
