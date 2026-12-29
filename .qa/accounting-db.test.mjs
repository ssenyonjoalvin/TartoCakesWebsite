/**
 * Runs the accounting rules against a real but temporary database, which is
 * created from the migrations and deleted afterwards. Your own data is not used.
 */
import 'dotenv/config';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import mariadb from 'mariadb';
import { isLocalDatabase, parseDatabaseUrl } from '../src/lib/db-url.ts';

const own = parseDatabaseUrl();
if (!isLocalDatabase(own.host)) throw new Error('This test only runs against a local database.');
const name = `tarto_qa_${randomUUID().slice(0, 8)}`;
const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${name}`;
process.env.DATABASE_URL = url.href; // Before the app's own client connects.

const me = { name: 'QA Cashier' };
let server, prisma, days;
const pay = (extra = {}) => days.recordPayment(me, { formId: randomUUID(), methodId: 'method_cash', amount: 10_000, description: 'Walk-in', ...extra });
const spend = (extra = {}) => days.recordExpense(me, { formId: randomUUID(), methodId: 'method_cash', amount: 1_000, description: 'Transport', ...extra });
const open = () => prisma.businessDay.findFirstOrThrow({ where: { openSlot: 1 } });
const refuses = (promise, message) => assert.rejects(promise, (error) => error instanceof days.AccountingError && message.test(error.message));

before(async () => {
  server = await mariadb.createConnection({ ...own, database: undefined, allowPublicKeyRetrieval: true });
  await server.query(`CREATE DATABASE \`${name}\``);
  const cli = createRequire(import.meta.url).resolve('prisma/build/index.js');
  const result = spawnSync(process.execPath, [cli, 'migrate', 'deploy'], { env: process.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  ({ prisma } = await import('../src/lib/prisma.ts'));
  days = await import('../src/lib/accounting-days.ts');
});
after(async () => {
  if (!server) return;
  await server.query(`DROP DATABASE IF EXISTS \`${name}\``);
  await server.end();
  setTimeout(() => process.exit(), 200).unref(); // The app keeps its pool open on purpose.
});

test('nothing can be recorded before the day is open', () => refuses(pay(), /No day is open/));

test('the first day needs starting cash, and only one day can open', async () => {
  await refuses(days.openDay(me), /cash you are starting with/);
  const results = await Promise.allSettled([days.openDay(me, 100_000), days.openDay(me, 100_000)]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal((await open()).openingCash, 100_000);
  await refuses(days.openDay(me, 5), /already open/);
});

test('sending the same form twice saves one entry', async () => {
  const formId = randomUUID();
  await Promise.all([pay({ formId }), pay({ formId })]);
  await Promise.all([spend({ formId }), spend({ formId })]);
  assert.equal(await prisma.payment.count({ where: { formId } }), 1);
  assert.equal(await prisma.expense.count({ where: { formId } }), 1);
});

test('hidden methods, zero amounts and unexplained expenses are refused', async () => {
  await prisma.paymentMethod.create({ data: { id: 'hidden', name: 'Old', active: false } });
  await refuses(pay({ methodId: 'hidden' }), /payment method/);
  await refuses(pay({ amount: 0 }), /above zero/);
  await refuses(spend({ description: ' ' }), /spent on/);
});

test('an order is never overpaid, even by two people at once', async () => {
  const updatedAt = new Date('2026-01-05T10:00:00Z');
  const { id: orderId } = await prisma.cakeOrder.create({ data: { name: 'QA', email: 'qa@example.invalid', phone: '0', message: '', status: 'COMPLETED', updatedAt } });
  await refuses(pay({ orderId }), /price agreed/);
  await pay({ orderId, agreedPrice: 100_000, amount: 40_000 });
  const results = await Promise.allSettled([pay({ orderId, amount: 60_000 }), pay({ orderId, amount: 60_000 })]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  await refuses(pay({ orderId, amount: 1 }), /balance of UGX 0/);
  await refuses(days.setAgreedPrice(orderId, 99_999), /already paid UGX 100,000/);
  await days.setAgreedPrice(orderId, 120_000);
  const order = await prisma.cakeOrder.findUnique({ where: { id: orderId } });
  assert.equal(order.agreedPrice, 120_000);
  assert.equal(order.updatedAt.getTime(), updatedAt.getTime(), 'the dashboard would move this sale to today');
});

test('a mistake is voided once, with a reason, and is kept', async () => {
  const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: null } });
  await refuses(days.voidEntry(me, 'payment', payment.id, ' '), /why/);
  await days.voidEntry(me, 'payment', payment.id, 'Typed twice');
  await refuses(days.voidEntry(me, 'payment', payment.id, 'Again'), /only once/);
  assert.equal((await prisma.payment.findUnique({ where: { id: payment.id } })).voidReason, 'Typed twice');
});

test('closeDay: saves the figures, and a difference needs a note', async () => {
  await pay({ methodId: 'method_mobile_money', amount: 200_000 });
  const day = await open();
  // 100,000 opening + 100,000 order cash - 1,000 expense. The mobile money is not held.
  const close = (countedCash, note = '') => days.closeDay(me, { dayId: day.id, countedCash, note });
  await refuses(close(198_000), /note/i);
  assert.ok(await open(), 'a refused closing must leave the day open');
  await close(198_000, ' Short by 1,000 ');
  const saved = await prisma.businessDay.findUnique({ where: { id: day.id } });
  assert.equal(saved.openSlot, null);
  assert.ok(saved.closedAt);
  assert.equal(saved.closedByName, me.name);
  assert.deepEqual(
    [saved.sales, saved.cashierExpenses, saved.otherExpenses, saved.salesNotHeld, saved.expectedCash, saved.countedCash, saved.note],
    [300_000, 1_000, 0, 200_000, 199_000, 198_000, 'Short by 1,000']
  );
  assert.deepEqual(saved.salesByMethod.map((row) => [row.name, row.total]).sort(), [['Cash', 100_000], ['Mobile Money', 200_000]]);
  await refuses(pay(), /No day is open/);
  await refuses(days.openDay(me), /already been closed/);
});

test('closeDay: a payment saved during closing is counted or refused, never lost', async () => {
  const day = await prisma.businessDay.findFirstOrThrow({ orderBy: { date: 'desc' } });
  for (let round = 0; round < 5; round += 1) {
    await days.reopenDay(me, day.id);
    const [, ...payments] = await Promise.allSettled([
      days.closeDay(me, { dayId: day.id, countedCash: 1, note: 'race' }), pay(), pay(), pay(),
    ]);
    const { sales } = await prisma.businessDay.findUnique({ where: { id: day.id } });
    const { _sum } = await prisma.payment.aggregate({ where: { dayId: day.id, voidedAt: null }, _sum: { amount: true } });
    assert.equal(sales, _sum.amount, `round ${round}, ${payments.filter((item) => item.status === 'fulfilled').length} payments saved`);
  }
});

test('closeDay: the next day starts from the counted cash, and then the old day is final', async () => {
  const yesterday = await prisma.businessDay.findFirstOrThrow({ orderBy: { date: 'desc' } });
  await prisma.businessDay.update({ where: { id: yesterday.id }, data: { date: '2026-01-01', countedCash: 198_000 } });
  assert.equal((await days.openDay(me, 5)).openingCash, 198_000);
  await refuses(days.reopenDay(me, yesterday.id), /newer day/);
  await refuses(days.closeDay(me, { dayId: yesterday.id, countedCash: 0, note: 'x' }), /already closed/);
  await prisma.businessDay.updateMany({ where: { openSlot: 1 }, data: { date: '2026-01-02' } });
  await refuses(days.openDay(me), /2026-01-02 is still open/);
});
