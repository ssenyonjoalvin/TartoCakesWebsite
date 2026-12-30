import test from 'node:test';
import assert from 'node:assert/strict';
import { salesFigures, salesSpans } from '../src/lib/dashboard-sales.ts';
import { reportRange } from '../src/lib/report-range.ts';
import { calculateDay, parseAmount, totalsByMethod } from '../src/lib/accounting.ts';

const cash = { id: 'cash', name: 'Cash', heldByCashier: true };
const momo = { id: 'momo', name: 'Mobile Money', heldByCashier: false };
const mtn = { id: 'mtn', name: 'MTN Merchant Code', heldByCashier: false };
const entry = (amount, method = cash, voided = false) => ({ amount, method, voided });

test('calculateDay: the worked example from the plan', () => {
  assert.deepEqual(
    calculateDay({
      openingCash: 100_000,
      payments: [entry(150_000), entry(100_000), entry(200_000, momo), entry(50_000, mtn)],
      expenses: [entry(80_000)],
    }),
    { openingCash: 100_000, sales: 500_000, totalSales: 600_000, cashierExpenses: 80_000, otherExpenses: 0, salesNotHeld: 250_000, cashAtHand: 270_000 }
  );
});

test('calculateDay: a day with no entries keeps its opening cash', () => {
  assert.deepEqual(
    calculateDay({ openingCash: 40_000, payments: [], expenses: [] }),
    { openingCash: 40_000, sales: 0, totalSales: 40_000, cashierExpenses: 0, otherExpenses: 0, salesNotHeld: 0, cashAtHand: 40_000 }
  );
});

test("calculateDay: the admin's switch decides, not the method's name", () => {
  const day = (heldByCashier) => calculateDay({ openingCash: 0, payments: [entry(50_000, { ...mtn, heldByCashier })], expenses: [] });
  assert.equal(day(false).cashAtHand, 0);
  assert.equal(day(true).cashAtHand, 50_000);
  assert.equal(day(true).salesNotHeld, 0);
  const renamed = { id: 'cash', name: 'Mobile Money', heldByCashier: true };
  assert.equal(calculateDay({ openingCash: 0, payments: [entry(10_000, renamed)], expenses: [] }).cashAtHand, 10_000);
});

test("calculateDay: spending the supervisor's money leaves the cashier's cash alone", () => {
  const day = calculateDay({ openingCash: 100_000, payments: [entry(60_000, momo)], expenses: [entry(20_000, momo), entry(5_000)] });
  assert.equal(day.otherExpenses, 20_000);
  assert.equal(day.cashierExpenses, 5_000);
  assert.equal(day.cashAtHand, 95_000);
});

test('calculateDay: voided entries count nowhere', () => {
  const day = calculateDay({
    openingCash: 0,
    payments: [entry(30_000), entry(99_000, cash, true), entry(99_000, momo, true)],
    expenses: [entry(1_000), entry(99_000, cash, true), entry(99_000, momo, true)],
  });
  assert.deepEqual(day, { openingCash: 0, sales: 30_000, totalSales: 30_000, cashierExpenses: 1_000, otherExpenses: 0, salesNotHeld: 0, cashAtHand: 29_000 });
});

test('calculateDay: a shortage shows as a negative figure, not zero', () => {
  assert.equal(calculateDay({ openingCash: 0, payments: [], expenses: [entry(5_000)] }).cashAtHand, -5_000);
});

test('sales are split by method without voided entries', () => {
  assert.deepEqual(totalsByMethod([entry(10), entry(20, momo), entry(5), entry(99, momo, true)]), [{ ...cash, total: 15 }, { ...momo, total: 20 }]);
});

test('amounts are read as whole shillings or refused', () => {
  for (const [text, amount] of [['50000', 50_000], ['50,000', 50_000], [' UGX 1,250,000 ', 1_250_000], ['0', 0]]) assert.equal(parseAmount(text), amount, text);
  for (const text of ['', '50.5', '-5', '5,00', '1e5', 'abc', '100000001', null]) assert.equal(parseAmount(text), null, String(text));
});

test('report periods cover the right trading days', () => {
  const range = (period, from = '', to = '', today = '2026-12-30') => { const r = reportRange({ period, from, to }, today); return [r.period, r.from, r.to]; };
  assert.deepEqual(range('today'), ['today', '2026-12-30', '2026-12-30']);
  assert.deepEqual(range('week'), ['week', '2026-12-28', '2026-12-30']); // Monday
  assert.deepEqual(range('week', '', '', '2027-01-03'), ['week', '2026-12-28', '2027-01-03']); // A Sunday, across the year
  assert.deepEqual(range('week', '', '', '2026-12-28'), ['week', '2026-12-28', '2026-12-28']);
  assert.deepEqual(range('nonsense'), ['month', '2026-12-01', '2026-12-30']);
  assert.deepEqual(range('all'), ['all', '', '']);
  assert.deepEqual(range('custom', '2026-05-09', '2026-05-01'), ['custom', '2026-05-01', '2026-05-09']);
  assert.deepEqual(range('custom', '2026-02-31', 'x'), ['custom', '', '']);
});

test('dashboard periods and the ones before them', () => {
  const spans = (period, today) => { const { current, previous } = salesSpans(period, today); return [current.from, current.to, previous.from, previous.to]; };
  assert.deepEqual(spans('today', '2027-01-01'), ['2027-01-01', '2027-01-01', '2026-12-31', '2026-12-31']);
  assert.deepEqual(spans('week', '2027-01-03'), ['2026-12-28', '2027-01-03', '2026-12-21', '2026-12-27']);
  assert.deepEqual(spans('month', '2027-01-15'), ['2027-01-01', '2027-01-15', '2026-12-01', '2026-12-31']);
  assert.deepEqual(spans('month', '2028-03-31'), ['2028-03-01', '2028-03-31', '2028-02-01', '2028-02-29']);
  assert.deepEqual(spans('year', '2026-12-30'), ['2026-01-01', '2026-12-30', '2025-01-01', '2025-12-31']);
});

test('dashboard sales: every shilling is in one bar, and walk-ins are separate', () => {
  const day = (date, amount, walkIn = false, count = 1) => ({ date, amount, walkIn, count });
  const takings = [day('2026-12-01', 10, true, 2), day('2026-12-08', 20), day('2026-12-31', 40, true), day('2026-11-30', 1000), day('2026-01-01', 5)];
  const month = salesFigures('month', '2026-12-31', takings, []);
  assert.deepEqual([month.total, month.change, month.walkIns], [70, 70 - 1000, { amount: 50, count: 3 }]);
  assert.deepEqual(month.buckets.map((item) => item.revenue), [10, 20, 0, 0, 40]);
  const year = salesFigures('year', '2026-12-31', takings, []);
  assert.deepEqual([year.total, year.buckets.length, year.buckets[0].revenue, year.buckets[10].revenue], [1075, 12, 5, 1000]);
  const today = salesFigures('today', '2026-12-31', takings, [{ hour: 0, amount: 15 }, { hour: 23, amount: 25 }]);
  assert.deepEqual([today.total, today.buckets[0], today.buckets[7]], [40, { label: '12am', revenue: 15 }, { label: '9pm', revenue: 25 }]);
});
