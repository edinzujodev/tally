import { currenciesByUse, monthlySeries, statusTotals, topClients } from './charts.js';

const inv = (over) => ({
  number: 'X', currency: 'EUR', status: 'sent', date: '2026-12-10', terms: '30', amountPaid: 0,
  items: [{ id: 'a', description: 'x', quantity: 1, unit: 'project', rate: 100 }], taxes: [], client: { name: 'Acme' }, ...over,
});
const now = new Date(2026, 11, 21);

describe('charts', () => {
  it('lists currencies by how often they are used', () => {
    expect(currenciesByUse([inv({}), inv({ currency: 'USD' }), inv({ currency: 'USD' })])).toEqual(['USD', 'EUR']);
    expect(currenciesByUse([])).toEqual([]);
  });

  it('builds six months ending this month, splitting paid and unpaid', () => {
    const s = monthlySeries([
      inv({ status: 'paid' }),
      inv({ date: '2026-12-02', amountPaid: 30 }),
      inv({ date: '2026-11-15' }),
      inv({ status: 'draft' }),
      inv({ currency: 'USD' }),
      inv({ date: '2025-01-01' }),
    ], 'EUR', now);
    expect(s.map((m) => m.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(s[5]).toMatchObject({ paid: 130, unpaid: 70 });
    expect(s[4]).toMatchObject({ paid: 0, unpaid: 100 });
  });

  it('crosses a year boundary', () => {
    const s = monthlySeries([], 'EUR', new Date(2026, 1, 5));
    expect(s[0].key).toBe('2025-09');
    expect(s[5].key).toBe('2026-02');
  });

  it('totals by status, treating late sent invoices as overdue', () => {
    const t = statusTotals([
      inv({ status: 'paid' }), inv({ status: 'draft' }), inv({ status: 'sent', date: '2020-01-01' }), inv({ status: 'sent', date: '2999-01-01' }),
    ], 'EUR');
    expect(t).toEqual({ paid: 100, draft: 100, overdue: 100, sent: 100 });
  });

  it('ranks clients, ignoring drafts and other currencies', () => {
    const top = topClients([
      inv({ client: { name: 'A' } }), inv({ client: { name: 'B' }, items: [{ id: 'a', quantity: 3, unit: 'project', rate: 100 }] }),
      inv({ client: { name: 'A' } }), inv({ client: { name: 'C' }, status: 'draft' }), inv({ client: { name: 'D' }, currency: 'USD' }),
    ], 'EUR');
    expect(top).toEqual([{ name: 'B', total: 300 }, { name: 'A', total: 200 }]);
  });
});
