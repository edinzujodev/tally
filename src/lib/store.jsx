import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';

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

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw);
    return { ...initialState, ...parsed, profile: migrateProfile(parsed.profile) };
  } catch {
    return initialState;
  }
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

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save data', e);
    }
  }, [state]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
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
