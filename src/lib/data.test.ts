import { describe, expect, it } from 'vitest';
import { CSV_HEADER, exportJson, invoicesCsv, parseBackup } from './data';

const state = {
  profile: { name: 'Northwind' },
  clients: [{ id: 'c1', name: 'Maple & Pine' }],
  invoices: [{
    id: 'i1', number: 'INV-0001', status: 'paid', date: '2026-10-05', terms: '30', currency: 'EUR', client: { name: 'Harbor, "Light" Ltd' },
    items: [{ quantity: 2, rate: 50 }], taxes: [{ id: 't', name: 'PDV', rate: 17 }], amountPaid: 117,
  }],
};

describe('backup file', () => {
  it('round-trips through export and import', () => {
    const parsed = parseBackup(exportJson(state));
    expect(parsed.error).toBeUndefined();
    expect(parsed.data).toEqual({ profile: state.profile, clients: state.clients, invoices: state.invoices, expenses: [] });
  });

  it('accepts the plain data shape too', () => {
    expect(parseBackup(JSON.stringify({ profile: {}, clients: [], invoices: [] })).data).toBeDefined();
  });

  it('rejects files that are not backups', () => {
    expect(parseBackup('not json').error).toMatch(/not a valid/);
    expect(parseBackup('{"hello":1}').error).toMatch(/does not look like/);
    expect(parseBackup(JSON.stringify({ profile: {}, clients: {}, invoices: [] })).error).toMatch(/does not look like/);
  });

  it('rejects entries without an id or with a repeated id', () => {
    const base = { profile: {}, clients: [], invoices: [] };
    expect(parseBackup(JSON.stringify({ ...base, clients: [{ name: 'x' }] })).error).toMatch(/without an id/);
    expect(parseBackup(JSON.stringify({ ...base, invoices: [{ id: 'a' }, { id: 'a' }] })).error).toMatch(/twice/);
  });
});

describe('spreadsheet export', () => {
  it('writes one row per invoice with totals and escapes quotes and commas', () => {
    const lines = invoicesCsv(state.invoices).trim().split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines[1]).toBe('INV-0001,2026-10-05,2026-11-04,paid,"Harbor, ""Light"" Ltd",EUR,100.00,17.00,117.00,117.00,0.00');
  });

  it('does not let a client name run as a spreadsheet formula', () => {
    const csv = invoicesCsv([{ ...state.invoices[0], client: { name: '=HYPERLINK("http://evil.example")' } }]);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  });

  it('writes just the header when there are no invoices', () => {
    expect(invoicesCsv([])).toBe(CSV_HEADER.join(',') + '\r\n');
  });
});
