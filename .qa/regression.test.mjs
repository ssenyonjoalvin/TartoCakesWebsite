import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEventDate, todayInKampala } from '../src/lib/quote-form.ts';
import { parseDatabaseUrl } from '../src/lib/db-url.ts';
import { getAuthSecret } from '../src/lib/auth-secret.ts';
import { paginateItems } from '../src/lib/table-pagination.ts';
import { notificationReadKey, readNotificationIds } from '../src/lib/notification-read-state.ts';

test('notification read receipts isolate users and record types', () => {
  const keys = [
    notificationReadKey('admin-a', 'inquiry-order-1'),
    notificationReadKey('admin-a', 'review-review-1'),
    notificationReadKey('admin-b', 'inquiry-order-2'),
  ];
  assert.deepEqual(readNotificationIds('admin-a', keys, 'inquiry'), ['order-1']);
  assert.deepEqual(readNotificationIds('admin-a', keys, 'review'), ['review-1']);
  assert.deepEqual(readNotificationIds('admin-c', keys, 'inquiry'), []);
  assert.equal(notificationReadKey('admin-a', 'inquiry-order-1'), keys[0]);
});

test('calendar validation rejects rolled-over and malformed dates', () => {
  for (const value of ['2026-02-30', '2026-13-01', '2026-00-10', '2026-1-01', 'not-a-date']) assert.equal(parseEventDate(value), null);
  assert.equal(parseEventDate('2028-02-29')?.toISOString(), '2028-02-29T12:00:00.000Z');
});

test('bakery date crosses midnight in Kampala rather than UTC', () => {
  assert.equal(todayInKampala(new Date('2026-11-25T20:59:00Z')), '2026-11-25');
  assert.equal(todayInKampala(new Date('2026-11-25T21:00:00Z')), '2026-11-26');
});

test('database verification modes never disable certificate verification', () => {
  for (const mode of ['VERIFY_CA', 'VERIFY_IDENTITY']) assert.equal(parseDatabaseUrl(`mysql://local@localhost/test?ssl-mode=${mode}`).ssl.rejectUnauthorized, true);
  assert.equal(parseDatabaseUrl('mysql://local@localhost/test?ssl-mode=REQUIRED').ssl.rejectUnauthorized, false);
  assert.equal(parseDatabaseUrl('mysql://local@localhost/test?ssl-mode=DISABLED').ssl, undefined);
});

test('production authentication refuses a missing or short signing secret', () => {
  const previous = { mode: process.env.NODE_ENV, secret: process.env.AUTH_SECRET };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.AUTH_SECRET;
    assert.throws(() => getAuthSecret());
    process.env.AUTH_SECRET = 'short';
    assert.throws(() => getAuthSecret());
  } finally {
    for (const [key, value] of [['NODE_ENV', previous.mode], ['AUTH_SECRET', previous.secret]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('pagination remains valid when filtering removes the current page', () => {
  const result = paginateItems([1, 2], 9, 10);
  assert.equal(result.page, 1);
  assert.deepEqual(result.items, [1, 2]);
  assert.equal(paginateItems([], 9).from, 0);
});


 test('request basket validates quantities and preserves separate cake selections', async () => {
  const { parseRequestItems, requestItemsSummary } = await import('../src/lib/request-basket.ts');
  const big = {cakeName:'Birthday Cake',size:'Large',flavor:'Vanilla',wording:'Happy birthday',quantity:1};
  const small = {...big,size:'Small',quantity:10,wording:''};
  const parsed = parseRequestItems(JSON.stringify([big,small]));
  assert.equal(parsed.reduce((n,i)=>n+i.quantity,0),11);
  assert.match(requestItemsSummary(parsed), /10 x Birthday Cake/);
  for (const quantity of [0,-1,101,1.5,'10']) assert.throws(()=>parseRequestItems(JSON.stringify([{...big,quantity}])));
  assert.throws(()=>parseRequestItems('[]'));
  assert.throws(()=>parseRequestItems(JSON.stringify(Array(21).fill(big))));
  assert.throws(()=>parseRequestItems(JSON.stringify([{...big,flavor:''}])));
 });

test('compare ids are cleaned, de-duplicated and capped at three', async () => {
  const { parseCompareIds, compareHref } = await import('../src/lib/compare.ts');
  assert.deepEqual(parseCompareIds('a-cake, b-cake ,a-cake'), ['a-cake', 'b-cake']);
  assert.deepEqual(parseCompareIds('a,b,c,d'), ['a', 'b', 'c']);
  assert.deepEqual(parseCompareIds(['a', 'b']), ['a', 'b']);
  assert.deepEqual(parseCompareIds('<script>,../etc,,-x,ok'), ['ok']);
  assert.deepEqual(parseCompareIds(undefined), []);
  assert.equal(compareHref(['x', 'y', 'x']), '/cakes/compare?ids=x,y');
});

test('compare rows line up attributes and flag differences', async () => {
  const { buildCompareRows } = await import('../src/lib/compare.ts');
  const base = { slug: 'a', name: 'A', price: 100000, category: 'wedding', image: '', sizes: ['Small'], flavors: ['Vanilla'], occasionName: 'Wedding', reviewSummary: { average: 0, count: 0 } };
  const other = { ...base, slug: 'b', flavors: [], occasionName: null, reviewSummary: { average: 4.5, count: 2 } };
  const rows = Object.fromEntries(buildCompareRows([base, other]).map((r) => [r.key, r]));
  assert.equal(rows.sizes.differs, false);
  assert.equal(rows.flavors.differs, true);
  assert.deepEqual(rows.flavors.values, ['Vanilla', '—']);
  assert.deepEqual(rows.occasion.values, ['Wedding', 'Wedding Cakes']);
  assert.match(rows.rating.values[1], /4\.5 \/ 5 \(2 reviews\)/);
  assert.equal(rows.rating.values[0], 'No reviews yet');
});
