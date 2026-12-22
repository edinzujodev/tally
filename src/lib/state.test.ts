import { hydrate, migrateProfile, nextInvoiceNumber, reducer } from './state';
import { translate } from './ui';
import { BS } from './ui-bs';

describe('migrateProfile', () => {
  it('fills defaults for data saved by an older version', () => {
    const p = migrateProfile({ name: 'Acme', defaultNote: 'Old note', defaultLanguage: 'bs' });
    expect(p.defaultNotes['en-US']).toBe('Old note');
    expect(p.defaultLanguage).toBe('bs-BA');
    expect(p.defaultNote).toBeUndefined();
    expect(p.numbering.prefix).toBe('INV-');
    expect(p.taxPresets).toEqual([]);
    expect(p.uiLanguage).toBe('en-US');
  });

  it('treats existing data with a business name as already set up, and empty data as new', () => {
    expect(migrateProfile({ name: 'Acme' }).onboarded).toBe(true);
    expect(migrateProfile({}).onboarded).toBe(false);
    expect(migrateProfile({ name: 'Acme', onboarded: false }).onboarded).toBe(false);
  });
});

describe('hydrate', () => {
  it('drops time tracking data and keeps clients and invoices', () => {
    const data = hydrate({ clients: [{ id: 'c' }], invoices: [{ id: 'i' }], timeEntries: [{ id: 't' }], runningTimer: {} });
    expect(Object.keys(data).sort()).toEqual(['clients', 'expenses', 'invoices', 'profile']);
    expect(data.clients).toHaveLength(1);
  });
  it('copes with empty data', () => {
    expect(hydrate().invoices).toEqual([]);
  });
});

describe('reducer', () => {
  const base = hydrate({ clients: [{ id: 'c1', name: 'A' }], invoices: [{ id: 'i1', number: 'INV-0001', date: '2026-01-01', status: 'draft' }] });
  it('archives and restores a client', () => {
    const a = reducer(base, { type: 'client/archive', id: 'c1', archived: true });
    expect(a.clients[0].archived).toBe(true);
    expect(reducer(a, { type: 'client/archive', id: 'c1', archived: false }).clients[0].archived).toBe(false);
  });
  it('saves, updates and deletes invoices', () => {
    const added = reducer(base, { type: 'invoice/save', invoice: { id: 'i2', number: 'INV-0002' } });
    expect(added.invoices.map((i) => i.id)).toEqual(['i2', 'i1']);
    const edited = reducer(added, { type: 'invoice/save', invoice: { id: 'i1', number: 'X' } });
    expect(edited.invoices.find((i) => i.id === 'i1').number).toBe('X');
    expect(reducer(edited, { type: 'invoice/delete', id: 'i1' }).invoices).toHaveLength(1);
  });
  it('numbers the next invoice after the highest one', () => {
    expect(nextInvoiceNumber(base, '2026-02-01')).toBe('INV-0002');
    expect(nextInvoiceNumber(reducer(base, { type: 'invoice/delete', id: 'i1' }), '2026-02-01')).toBe('INV-0001');
  });
  it('replaces everything on import', () => {
    const next = reducer(base, { type: 'data/import', data: { clients: [], invoices: [] } });
    expect(next.clients).toEqual([]);
    expect(next.invoices).toEqual([]);
  });
});

describe('translate', () => {
  it('uses Bosnian when available, English otherwise, and fills placeholders', () => {
    expect(translate('bs-BA', 'Clients')).toBe(BS.Clients);
    expect(translate('bs-BA', 'Unknown text')).toBe('Unknown text');
    expect(translate('en-US', 'Welcome back, {name}.', { name: 'Ana' })).toBe('Welcome back, Ana.');
    expect(translate('bs-BA', 'Welcome back, {name}.', { name: 'Ana' })).toContain('Ana');
  });
});
