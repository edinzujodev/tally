import { currenciesInUse, inRange, presetRange, profitAndLoss } from './expenses';

const inv = (date: string, amount: number, extra: object = {}) =>
  ({ id: date + amount, number: 'X', status: 'paid', currency: 'EUR', date, terms: '15', customDueDate: '', items: [{ id: 'a', description: '', quantity: 1, unit: 'srv', rate: amount, dateFrom: '', dateTo: '' }], taxes: [], amountPaid: 0, ...extra }) as never;
const exp = (date: string, amount: number, category = 'Software', currency = 'EUR') => ({ id: date + amount + category, date, description: 'x', vendor: '', category, amount, currency, createdAt: 1 }) as never;

describe('profitAndLoss', () => {
  const range = { from: '2026-01-01', to: '2026-03-31' };
  it('adds paid income and expenses inside the range for one currency', () => {
    const r = profitAndLoss(
      [inv('2026-01-10', 1000), inv('2026-02-10', 500), inv('2025-12-31', 900), inv('2026-02-11', 700, { currency: 'USD' }), inv('2026-03-01', 400, { status: 'draft' })],
      [exp('2026-01-15', 200), exp('2026-02-20', 100, 'Travel'), exp('2026-04-01', 50), exp('2026-02-02', 80, 'Travel', 'USD')],
      'EUR',
      range
    );
    expect(r.income).toBe(1500);
    expect(r.spent).toBe(300);
    expect(r.net).toBe(1200);
    expect(r.months.map((m) => [m.key, m.income, m.expenses])).toEqual([['2026-01', 1000, 200], ['2026-02', 500, 100], ['2026-03', 0, 0]]);
    expect(r.categories).toEqual([{ category: 'Software', total: 200 }, { category: 'Travel', total: 100 }]);
    expect(r.top).toHaveLength(2);
  });
  it('counts only the paid part of a sent invoice', () => {
    expect(profitAndLoss([inv('2026-01-05', 1000, { status: 'sent', amountPaid: 250 })], [], 'EUR', range).income).toBe(250);
  });
});

describe('helpers', () => {
  it('checks a date against a range', () => {
    expect(inRange('2026-02-01', { from: '2026-01-01', to: '2026-02-01' })).toBe(true);
    expect(inRange('2026-02-02', { from: '2026-01-01', to: '2026-02-01' })).toBe(false);
  });
  it('lists currencies by use', () => {
    expect(currenciesInUse([{ currency: 'EUR' }], [{ currency: 'USD' }, { currency: 'USD' }])).toEqual(['USD', 'EUR']);
  });
  it('builds preset ranges', () => {
    expect(presetRange('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(presetRange('quarter', '2026-03-10')).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(presetRange('year', '2026-06-01')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(presetRange('lastYear', '2026-06-01')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });
});
