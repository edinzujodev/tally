export type LangCode = 'en-US' | 'bs-BA' | 'de-DE' | 'fr-FR' | 'es-ES';
export type Status = 'draft' | 'sent' | 'paid';
export type EffectiveStatus = Status | 'overdue';

// Form fields hold text while someone is typing, so amounts can be either.
export type Amount = number | string;

export interface Item {
  id: string;
  description: string;
  quantity: Amount;
  unit: string;
  rate: Amount;
  dateFrom: string;
  dateTo: string;
  customUnit?: string;
}

export interface Tax {
  id: string;
  name: string;
  rate: Amount;
}

export interface Party {
  name: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  vatId: string;
}

export interface Client {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  vatId: string;
  hourlyRate: Amount;
  currency: string;
  notes: string;
  createdAt: number;
  archived?: boolean;
}

export interface Invoice {
  id: string;
  number: string;
  status: Status;
  language: string;
  currency: string;
  date: string;
  terms: string;
  customDueDate: string;
  poNumber: string;
  clientId: string;
  client: Client | null;
  from: Party;
  items: Item[];
  taxes: Tax[];
  amountPaid: Amount;
  repeat?: 'none' | 'monthly';
  nextCreated?: boolean;
  bank?: string;
  note: string;
  footer: string;
  logo: string;
  createdAt: number;
  updatedAt?: number;
}

export interface Numbering {
  prefix: string;
  digits: number;
  includeYear: boolean;
}

export interface TaxPreset {
  id: string;
  name: string;
  rate: Amount;
}

export interface Profile extends Party {
  email: string;
  logo: string;
  bankDetails: string;
  uiLanguage: LangCode;
  defaultCurrency: string;
  defaultLanguage: LangCode;
  defaultFooter: string;
  defaultNotes: Record<string, string>;
  numbering: Numbering;
  taxPresets: TaxPreset[];
}

export interface AppData {
  profile: Profile;
  clients: Client[];
  invoices: Invoice[];
}

export type StorageMode = 'server' | 'browser';
