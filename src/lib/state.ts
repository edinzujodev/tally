import type { AppData, Client, Expense, Invoice, InvoiceStyle, Profile, Status } from './types';
import { DEFAULT_NUMBERING, nextNumber, normalizeNumbering } from './numbering';
import { uid } from './id';
import { normLang } from './i18n';

export const DEFAULT_COLOR = '#5b4fe0';
export const STYLES: InvoiceStyle[] = ['classic', 'modern', 'minimal'];

export const defaultProfile: Profile = {
  name: '',
  address: '',
  city: '',
  zip: '',
  country: '',
  vatId: '',
  email: '',
  logo: '',
  bankDetails: '',
  uiLanguage: 'en-US',
  defaultCurrency: 'BAM',
  defaultLanguage: 'en-US',
  defaultFooter: '',
  defaultNotes: {
    'en-US': 'Thank you for your business.',
    'bs-BA': 'Hvala na saradnji.',
    'de-DE': 'Vielen Dank für Ihr Vertrauen.',
    'fr-FR': 'Merci pour votre confiance.',
    'es-ES': 'Gracias por su confianza.',
  },
  numbering: DEFAULT_NUMBERING,
  taxPresets: [],
  invoiceColor: DEFAULT_COLOR,
  invoiceStyle: 'classic',
  signature: '',
  themes: [],
  onboarded: false,
};

export const initialState: AppData = { profile: defaultProfile, clients: [], invoices: [], expenses: [] };

// Fills in anything missing, so data saved by an older version keeps working.
export function migrateProfile(p: Partial<Profile> & { defaultNote?: string } = {}): Profile {
  const profile = { ...defaultProfile, ...p, defaultNotes: { ...defaultProfile.defaultNotes, ...(p.defaultNotes || {}) } };
  if (p.defaultNote && !p.defaultNotes) profile.defaultNotes['en-US'] = p.defaultNote;
  delete profile.defaultNote;
  profile.defaultLanguage = normLang(profile.defaultLanguage);
  profile.uiLanguage = normLang(profile.uiLanguage);
  profile.numbering = normalizeNumbering(p.numbering);
  profile.taxPresets = Array.isArray(p.taxPresets) ? p.taxPresets : [];
  profile.themes = Array.isArray(p.themes) ? p.themes.filter((t) => t && /^#[0-9a-f]{6}$/i.test(t.color)) : [];
  if (!/^#[0-9a-f]{6}$/i.test(profile.invoiceColor)) profile.invoiceColor = DEFAULT_COLOR;
  if (!STYLES.includes(profile.invoiceStyle)) profile.invoiceStyle = 'classic';
  // Data saved before the setup guide existed counts as set up when it already has a business name.
  profile.onboarded = typeof p.onboarded === 'boolean' ? p.onboarded : Boolean(String(p.name || '').trim());
  return profile;
}

// Only the data Tally keeps today. Time tracking was removed; old entries in saved data are ignored.
export const hydrate = (data: Partial<AppData> = {}): AppData => ({
  profile: migrateProfile(data.profile),
  clients: Array.isArray(data.clients) ? data.clients : [],
  invoices: Array.isArray(data.invoices) ? data.invoices : [],
  expenses: Array.isArray(data.expenses) ? data.expenses : [],
});

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const copy = list.slice();
  copy[i] = item;
  return copy;
}

export type Action =
  | { type: 'profile/update'; patch: Partial<Profile> }
  | { type: 'client/save'; client: Client }
  | { type: 'client/archive'; id: string; archived: boolean }
  | { type: 'client/delete'; id: string }
  | { type: 'invoice/save'; invoice: Invoice }
  | { type: 'invoice/delete'; id: string }
  | { type: 'invoice/status'; id: string; status: Status }
  | { type: 'invoice/archive'; id: string; archived: boolean }
  | { type: 'expense/save'; expense: Expense }
  | { type: 'expense/delete'; id: string }
  | { type: 'data/import'; data: Partial<AppData> };

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'profile/update':
      return { ...state, profile: migrateProfile({ ...state.profile, ...action.patch }) };
    case 'client/save':
      return { ...state, clients: upsert(state.clients, action.client) };
    case 'client/archive':
      return {
        ...state,
        clients: state.clients.map((c) => (c.id === action.id ? { ...c, archived: Boolean(action.archived) } : c)),
      };
    case 'client/delete':
      return { ...state, clients: state.clients.filter((c) => c.id !== action.id) };
    case 'invoice/save':
      return { ...state, invoices: upsert(state.invoices, action.invoice) };
    case 'invoice/delete':
      return { ...state, invoices: state.invoices.filter((i) => i.id !== action.id) };
    case 'invoice/status':
      return {
        ...state,
        invoices: state.invoices.map((i) => (i.id === action.id ? { ...i, status: action.status } : i)),
      };
    case 'invoice/archive':
      return {
        ...state,
        invoices: state.invoices.map((i) => (i.id === action.id ? { ...i, archived: Boolean(action.archived) } : i)),
      };
    case 'expense/save':
      return { ...state, expenses: upsert(state.expenses, action.expense) };
    case 'expense/delete':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };
    case 'data/import':
      return hydrate(action.data);
    default:
      return state;
  }
}

// The number for a new invoice, following the numbering settings in Configuration.
export const nextInvoiceNumber = (state: AppData, isoDate?: string) => nextNumber(state.invoices, state.profile.numbering, isoDate);

export { uid };
