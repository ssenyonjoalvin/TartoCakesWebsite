import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEventDate, todayInKampala } from '../src/lib/quote-form.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { isLocalDatabase, parseDatabaseUrl } from '../src/lib/db-url.ts';
import { pageInfo, pageParam } from '../src/lib/admin-table-query.ts';
import { csvCell } from '../src/lib/csv.ts';
import { fitWithin } from '../src/lib/shrink-photo.ts';
import { firstAdminPassword } from '../prisma/first-admin.ts';
import { getAuthSecret } from '../src/lib/auth-secret.ts';
import { paginateItems } from '../src/lib/table-pagination.ts';
import { canAccess, EDITOR_PERMISSIONS, landingPage, missingForAccounting, parsePermissions, permissionsFor } from '../src/lib/permissions.ts';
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
  for (const query of ['', '?sslaccept=strict', '?sslaccept=accept_invalid_certs', '?ssl-mode=REQUIRED']) assert.equal(parseDatabaseUrl(`mysql://u:p@db.example.com:4000/test${query}`).ssl.rejectUnauthorized, true);
  assert.equal(parseDatabaseUrl('mysql://u:p@db.example.com/test?ssl-mode=DISABLED').ssl, undefined);
  assert.equal(parseDatabaseUrl('mysql://local@localhost/test').ssl, undefined);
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

test('sizes and flavours in a different order are not a difference', async () => {
  const { buildCompareRows } = await import('../src/lib/compare.ts');
  const base = { slug: 'a', name: 'A', price: 1, category: 'wedding', image: '', sizes: ['6"', '8"'], flavors: ['Vanilla', 'Chocolate'], occasionName: 'Wedding', reviewSummary: { average: 0, count: 0 } };
  const rowsFor = (other) => Object.fromEntries(buildCompareRows([base, { ...base, slug: 'b', ...other }]).map((r) => [r.key, r]));
  const same = rowsFor({ sizes: ['8"', '6"'], flavors: ['chocolate', 'Vanilla'] });
  assert.equal(same.sizes.differs, false);
  assert.equal(same.flavors.differs, false);
  assert.deepEqual(same.sizes.values, ['6", 8"', '8", 6"']);
  assert.equal(rowsFor({ flavors: ['Vanilla'] }).flavors.differs, true);
});

test('a compare link never discards a saved shortlist', async () => {
  const { reconcileShortlist } = await import('../src/lib/compare.ts');
  const check = (saved, requested, available, kept, adopt) =>
    assert.deepEqual(reconcileShortlist(saved, requested, available), { kept, adopt });
  check([], ['a', 'b'], ['a', 'b'], [], true); // nothing saved yet
  check(['b', 'a'], ['a', 'b'], ['a', 'b'], ['b', 'a'], true); // same cakes, other order
  check(['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c'], ['a', 'b'], true); // one added
  check(['a', 'x'], ['a', 'b'], ['a', 'b'], ['a', 'x'], false); // partial overlap
  check(['x', 'y'], [], [], ['x', 'y'], false); // junk or empty link
  check(['a', 'gone'], ['a', 'gone'], ['a'], ['a'], true); // unpublished cake is dropped
  check(['x', 'gone'], ['a', 'gone'], ['a'], ['x'], false); // dropped, but x is still protected
});

test('deleted sizes never show as raw ids', async () => {
  const { resolveSizeNames } = await import('../src/lib/cake-sizes.ts');
  const live = 'cmb2x0k3p0000v8l4h2r9t6qz';
  const deleted = 'cmb2x0k3p0001v8l4h2r9t6qz';
  assert.deepEqual(resolveSizeNames([live, deleted, '10"', 'custom'], new Map([[live, '8"']])), ['8"', '10"', 'custom']);
});

test('servings show only for sizes where they were entered', async () => {
  const { servingsBySize } = await import('../src/lib/cake-sizes.ts');
  const { buildCompareRows, sizeLabel } = await import('../src/lib/compare.ts');
  const sizeServings = servingsBySize([{ name: '8"', servings: 20 }, { name: '10"', servings: null }, { name: '12"', servings: 0 }]);
  assert.deepEqual(sizeServings, { '8"': 20 });
  assert.equal(sizeLabel('8"', sizeServings), '8" (serves about 20)');
  assert.equal(sizeLabel('10"', sizeServings), '10"');
  const cake = { slug: 'a', name: 'A', price: 1, category: 'wedding', image: '', description: '', sizes: ['8"', '10"'], sizeServings, flavors: [], occasionName: null, reviewSummary: { average: 0, count: 0 } };
  assert.equal(buildCompareRows([cake]).find((r) => r.key === 'sizes').values[0], '8" (serves about 20), 10"');
});

test('top rated needs a clear, well-reviewed winner', async () => {
  const { pickTopRated } = await import('../src/lib/compare.ts');
  const pick = (...summaries) => pickTopRated(summaries.map(([average, count], n) => ({ slug: 'abc'[n], reviewSummary: { average, count } })));
  assert.equal(pick([4.2, 9], [4.8, 30]), 'b');
  assert.equal(pick([4.2, 9], [4.8, 3], [0, 0]), 'b');
  assert.equal(pick([5, 1], [4.8, 30]), null); // highest average, too few reviews
  assert.equal(pick([4.81, 9], [4.79, 9]), null); // both display as 4.8
  assert.equal(pick([5, 12], [0, 0]), null); // nothing to beat
  assert.equal(pick([0, 0], [0, 0]), null);
});

test('long descriptions are cut at a word', async () => {
  const { shorten } = await import('../src/lib/compare.ts');
  assert.equal(shorten('  Short\n text. '), 'Short text.');
  assert.equal(shorten('Soft sponge, with cream', 14), 'Soft sponge…');
  assert.equal(shorten('x'.repeat(20), 5), 'xxxxx…');
});

test('the WhatsApp question lists each cake, chosen options and the link', async () => {
  const { buildWhatsAppCompareMessage } = await import('../src/lib/whatsapp.ts');
  const text = buildWhatsAppCompareMessage([
    { name: 'Red Velvet', listedPrice: 'UGX 120,000', size: '8"', flavor: '' },
    { name: 'Marble', listedPrice: 'UGX 90,000' },
  ], 'https://example.com/c?ids=a,b');
  assert.match(text, /1\. Red Velvet\n• Listed price \(to be confirmed\): UGX 120,000\n• Size: 8"\n2\. Marble/);
  assert.doesNotMatch(text, /Flavour|undefined/);
  assert.ok(text.includes('\nhttps://example.com/c?ids=a,b\n'));
});

test('comparison previews name the cakes and use a light photo', async () => {
  const { comparisonPreview, previewImage } = await import('../src/lib/link-preview.ts');
  const root = 'https://res.cloudinary.com/demo/image/upload/';
  const small = root + 'c_limit,w_1200,h_1200,q_auto,f_jpg/v12/tarto/products/a.png';
  assert.equal(previewImage(root + 'v12/tarto/products/a.png'), small);
  assert.equal(previewImage(small), small); // never resized twice
  assert.equal(previewImage('/images/a.jpg'), '/images/a.jpg');
  assert.deepEqual(comparisonPreview([{ name: 'A', image: '' }, { name: 'B', image: '/b.jpg' }]), { title: 'A vs B', image: { url: '/b.jpg', alt: 'B' } });
  assert.equal(comparisonPreview([{ name: 'A', image: '' }, { name: 'B', image: '' }]).image, null);
  assert.equal(comparisonPreview([{ name: 'A', image: '/a.jpg' }]), null);
});

test('every admin page checks the login before doing anything else', () => {
  const root = new URL('../src/app/admin/(dashboard)/', import.meta.url);
  const pages = readdirSync(root, { recursive: true }).map(String).filter((file) => /(^|[\\/])page\.tsx$/.test(file));
  assert.ok(pages.length >= 22, `expected the admin pages, found ${pages.length}`);
  for (const page of pages) {
    const source = readFileSync(new URL(page.replaceAll('\\', '/'), root), 'utf8');
    const body = source.slice(source.indexOf('export default async function'));
    // The first statement after the parameter list must be the check.
    assert.match(body, /^export default async function \w+\([\s\S]*?\) \{\s*(const session = )?await requireAdminSession\(/, page);
    assert.ok(body.indexOf('await ') === body.indexOf('await requireAdminSession('), `${page} awaits something before the check`);
    assert.doesNotMatch(source, /generateMetadata/, `${page} must not load data in generateMetadata`);
  }
});

test('every admin page names the access it needs', () => {
  const root = new URL('../src/app/admin/(dashboard)/', import.meta.url);
  // The profile is everyone's own, and settings only forwards to another page.
  const open = ['profile/page.tsx', 'settings/page.tsx'];
  for (const file of readdirSync(root, { recursive: true }).map((name) => String(name).replaceAll('\\', '/'))) {
    if (!/(^|\/)page\.tsx$/.test(file) || open.includes(file)) continue;
    assert.match(readFileSync(new URL(file, root), 'utf8'), /await requireAdminSession\("[\w.]+"\)/, file);
  }
});

test('every admin action and export checks access before touching data', () => {
  const root = new URL('../src/app/admin/(dashboard)/', import.meta.url);
  // These act on the signed-in person's own account or check access by type.
  const own = ['updateOwnProfile', 'updateProfilePhoto', 'removeProfilePhoto', 'markNotificationRead'];
  let actions = 0;
  for (const file of readdirSync(root, { recursive: true }).map((name) => String(name).replaceAll('\\', '/'))) {
    if (!file.endsWith('.ts')) continue;
    const source = readFileSync(new URL(file, root), 'utf8');
    if (file.endsWith('route.ts')) {
      assert.match(source, /canAccess\(session, "[\w.]+"\)/, file);
      continue;
    }
    if (!source.startsWith('"use server"')) continue;
    for (const part of source.split(/^export async function /m).slice(1)) {
      const name = part.match(/^\w+/)[0];
      const check = own.includes(name) ? 'await requireActionAccess(' : 'await requireActionAccess("';
      assert.ok(part.includes(check), `${file} ${name} has no access check`);
      assert.equal(part.indexOf('await '), part.indexOf(check), `${file} ${name} awaits something before the check`);
      actions += 1;
    }
  }
  assert.ok(actions >= 25, `expected the admin actions, found ${actions}`);
});

test('staff only get the access their role lists', () => {
  const admin = { role: 'ADMIN', permissions: permissionsFor({ role: 'ADMIN' }) };
  const editor = { role: 'EDITOR', permissions: permissionsFor({ role: 'EDITOR', staffRole: null }) };
  const cashier = { role: 'EDITOR', permissions: permissionsFor({ role: 'EDITOR', staffRole: { permissions: ['accounting.record'] } }) };
  assert.ok(canAccess(admin, 'ADMIN') && canAccess(admin, 'accounting.methods'));
  assert.deepEqual(editor.permissions, EDITOR_PERMISSIONS);
  assert.ok(!editor.permissions.some((id) => id.startsWith('accounting.')));
  assert.ok(canAccess(cashier, 'accounting.record'));
  for (const needed of ['ADMIN', 'orders.manage', 'customers.view', 'accounting.close']) assert.equal(canAccess(cashier, needed), false);
  // A damaged or empty role gives nothing, rather than falling back to Editor.
  assert.deepEqual(permissionsFor({ role: 'EDITOR', staffRole: { permissions: null } }), []);
  assert.deepEqual(parsePermissions(['ADMIN', 'made.up', 'orders.manage']), ['orders.manage']);
  assert.equal(landingPage(editor), '/admin');
  assert.equal(landingPage(cashier), '/admin/accounting');
  assert.equal(missingForAccounting(['accounting.close']), true);
  assert.equal(missingForAccounting(['accounting.close', 'accounting.record']), false);
  assert.equal(landingPage({ role: 'EDITOR', permissions: [] }), '/admin/profile');
});

test('setup recognises only databases on this computer as local', () => {
  for (const host of ['localhost', '127.0.0.1', '::1']) assert.equal(isLocalDatabase(host), true);
  for (const host of ['db.example.com', 'localhost.example.com', '10.0.0.5', '']) assert.equal(isLocalDatabase(host), false);
});

test('development never runs database setup by itself', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(scripts.predev, undefined);
});

test('a hosted database never gets a weak or example admin password', () => {
  for (const password of [undefined, '', 'TartoAdmin2026', 'short']) assert.throws(() => firstAdminPassword(password, false));
  assert.equal(firstAdminPassword('a-long-private-password', false), 'a-long-private-password');
  assert.equal(firstAdminPassword('', true), 'TartoAdmin2026');
});

test('only reads are repeated after a lost connection', () => {
  const source = readFileSync(new URL('../src/lib/prisma.ts', import.meta.url), 'utf8');
  const start = source.indexOf('READ_OPERATIONS = new Set([');
  const list = source.slice(start, source.indexOf(']);', start));
  assert.match(list, /findMany/);
  assert.doesNotMatch(list, /create|update|upsert|delete|execute/i);
});

test('table pages stay inside the available range', () => {
  assert.deepEqual(pageInfo(0, 5), { page: 1, totalPages: 1, total: 0, from: 0, to: 0, skip: 0, take: 10 });
  assert.deepEqual(pageInfo(25, 99), { page: 3, totalPages: 3, total: 25, from: 21, to: 25, skip: 20, take: 10 });
  for (const page of ['0', '-1', '1.5', 'abc', '99999999999']) assert.equal(pageParam({ page }), null);
  assert.equal(pageParam({ page: ['2', '3'] }), null);
  assert.equal(pageParam({ page: '4' }), 4);
});

test('exported order text cannot run as a spreadsheet formula', () => {
  assert.equal(csvCell('=HYPERLINK("http://x")'), '"\'=HYPERLINK(""http://x"")"');
  for (const value of ['@SUM(A1)', '-1+1', '+cmd|x']) assert.ok(csvCell(value).startsWith("\"'"), value);
  assert.equal(csvCell('-5000'), '"-5000"');
  assert.equal(csvCell('+256 700 000 000'), '"+256 700 000 000"');
  assert.equal(csvCell('Happy\nBirthday'), '"Happy Birthday"');
});

test('photos are scaled down to fit and never enlarged', () => {
  assert.deepEqual(fitWithin(4000, 3000), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
});

test('admin screens never show made-up people', () => {
  for (const file of ['app/admin/(dashboard)/customers/page.tsx', 'lib/admin-customers.ts', 'components/admin/CustomerDirectory.tsx']) {
    assert.doesNotMatch(readFileSync(new URL('../src/' + file, import.meta.url), 'utf8'), /demo|@email\.com|\(555\)/i, file);
  }
});

test('the request drawer never locks scrolling from JavaScript', async () => {
  // Sending a request replaces the drawer without a "close" event, so a lock
  // set by script would stay on and freeze the page. The CSS rule cannot.
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
  assert.doesNotMatch(await read('../src/components/RequestBasket.tsx'), /style\.overflow/);
  assert.match(await read('../src/app/globals.css'), /body:has\(\.drawer\[open\]\)\s*\{\s*overflow: hidden/);
});
