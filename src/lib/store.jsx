import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';

// "server": data lives in the local SQLite database (default).
// "browser": public demo build, data lives only in each visitor's own browser.
export const STORAGE_MODE = import.meta.env.VITE_STORAGE === 'browser' ? 'browser' : 'server';

// Browser storage key (public demo, and where data lived before the database); read once to migrate it, and kept as a backup.
const STORAGE_KEY = 'invoicly2:data:v1';

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

const defaultProfile = {
  name: '',
  address: '',
  city: '',
  zip: '',
  country: '',
  vatId: '',
  email: '',
  logo: '',
  defaultCurrency: 'BAM',
  defaultLanguage: 'en-US',
  defaultFooter: '',
  defaultNotes: { 'en-US': 'Thank you for your business.', 'bs-BA': 'Hvala na saradnji.' },
};

const initialState = {
  profile: defaultProfile,
  clients: [],
  invoices: [],
  timeEntries: [],
  runningTimer: null, // { description, clientId, rate, startedAt }
  nextInvoiceNumber: 1,
};

function migrateProfile(p = {}) {
  const prof = { ...defaultProfile, ...p, defaultNotes: { ...defaultProfile.defaultNotes, ...(p.defaultNotes || {}) } };
  if (p.defaultNote && !p.defaultNotes) prof.defaultNotes['en-US'] = p.defaultNote;
  delete prof.defaultNote;
  prof.defaultLanguage = String(prof.defaultLanguage).startsWith('bs') ? 'bs-BA' : 'en-US';
  return prof;
}

const hydrate = (data) => ({ ...initialState, ...data, profile: migrateProfile(data.profile) });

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

function upsert(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const copy = list.slice();
  copy[i] = item;
  return copy;
}

function reducer(state, action) {
  switch (action.type) {
    case 'profile/update':
      return { ...state, profile: { ...state.profile, ...action.patch } };
    case 'client/save':
      return { ...state, clients: upsert(state.clients, action.client) };
    case 'client/delete':
      return { ...state, clients: state.clients.filter((c) => c.id !== action.id) };
    case 'invoice/save': {
      const isNew = !state.invoices.some((i) => i.id === action.invoice.id);
      const num = parseInt(String(action.invoice.number).replace(/\D/g, ''), 10);
      const nextInvoiceNumber =
        isNew && !Number.isNaN(num) ? Math.max(state.nextInvoiceNumber, num + 1) : state.nextInvoiceNumber;
      // mark linked time entries as billed
      const billed = new Set(action.invoice.items.map((it) => it.timeEntryId).filter(Boolean));
      const timeEntries = billed.size
        ? state.timeEntries.map((t) => (billed.has(t.id) ? { ...t, invoiceId: action.invoice.id } : t))
        : state.timeEntries;
      return { ...state, invoices: upsert(state.invoices, action.invoice), nextInvoiceNumber, timeEntries };
    }
    case 'invoice/delete':
      return {
        ...state,
        invoices: state.invoices.filter((i) => i.id !== action.id),
        timeEntries: state.timeEntries.map((t) => (t.invoiceId === action.id ? { ...t, invoiceId: null } : t)),
      };
    case 'invoice/status':
      return {
        ...state,
        invoices: state.invoices.map((i) => (i.id === action.id ? { ...i, status: action.status } : i)),
      };
    case 'timer/start':
      return { ...state, runningTimer: { ...action.timer, startedAt: Date.now() } };
    case 'timer/update':
      return state.runningTimer ? { ...state, runningTimer: { ...state.runningTimer, ...action.patch } } : state;
    case 'timer/stop': {
      const t = state.runningTimer;
      if (!t) return state;
      const end = Date.now();
      const entry = {
        id: uid(),
        description: t.description || 'Untitled work',
        clientId: t.clientId || '',
        rate: Number(t.rate) || 0,
        start: t.startedAt,
        end,
        seconds: Math.max(1, Math.round((end - t.startedAt) / 1000)),
        invoiceId: null,
      };
      return { ...state, runningTimer: null, timeEntries: [entry, ...state.timeEntries] };
    }
    case 'timer/discard':
      return { ...state, runningTimer: null };
    case 'time/save':
      return { ...state, timeEntries: upsert(state.timeEntries, action.entry) };
    case 'time/delete':
      return { ...state, timeEntries: state.timeEntries.filter((t) => t.id !== action.id) };
    case 'data/import':
      return { ...initialState, ...action.data };
    case 'data/reset':
      return initialState;
    default:
      return state;
  }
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

export function formatInvoiceNumber(n) {
  return `INV-${String(n).padStart(4, '0')}`;
}

// Next number = highest number among existing invoices + 1 (so it restarts at 1 after deleting everything).
export function nextNumberFor(state) {
  const nums = state.invoices
    .map((i) => parseInt(String(i.number).replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  return nums.length ? Math.max(...nums) + 1 : 1;
}
