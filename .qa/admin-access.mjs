/**
 * Requests every admin page from a running LOCAL server without a login and
 * fails if any customer value from the local database appears in a response.
 *
 *   npm run build && npm run start      (in one terminal)
 *   npm run test:admin-access           (in another)
 *
 * It only reads. Redirects are not followed on purpose: the original leak was
 * inside the redirect response itself.
 */
import 'dotenv/config';
import { readdirSync } from 'node:fs';
import mariadb from 'mariadb';
import { isLocalDatabase, parseDatabaseUrl } from '../src/lib/db-url.ts';

const base = new URL(process.env.QA_BASE_URL ?? 'http://127.0.0.1:3000');
const db = parseDatabaseUrl();
if (!isLocalDatabase(base.hostname) || !isLocalDatabase(db.host)) {
  throw new Error('This check only runs against a local server and a local database.');
}

const connection = await mariadb.createConnection({ ...db, allowPublicKeyRetrieval: true });
const values = async (sql) => (await connection.query(sql)).flatMap((row) => Object.values(row));
const secrets = [
  ...(await values('SELECT email, phone FROM cake_orders ORDER BY createdAt DESC LIMIT 50')),
  ...(await values('SELECT email, phone FROM Customer ORDER BY updatedAt DESC LIMIT 50')),
  ...(await values('SELECT email FROM cake_reviews ORDER BY createdAt DESC LIMIT 50')),
  ...(await values('SELECT email FROM AdminUser')),
].filter((value) => typeof value === 'string' && value.length > 5);
const [cakeId] = await values('SELECT id FROM Cake LIMIT 1');
const [postId] = await values('SELECT id FROM BlogPost LIMIT 1');
await connection.end();
if (secrets.length === 0) throw new Error('No customer rows to look for. Run npm run db:seed:demo first.');

const root = new URL('../src/app/admin/(dashboard)/', import.meta.url);
const routes = readdirSync(root, { recursive: true })
  .map((file) => String(file).replaceAll('\\', '/'))
  .filter((file) => /(^|\/)page\.tsx$/.test(file))
  .map((file) => `/admin/${file.replace(/\/?page\.tsx$/, '')}`.replace(/\/$/, ''))
  .map((route) => route.replace('[id]', (route.includes('/blog/') ? postId : cakeId) ?? 'missing'));

function redirectTarget(response) {
  const location = response.headers.get('location');
  return location ? new URL(location, base) : null;
}

let failures = 0;
for (const route of ['/admin/orders/export', '/admin/customers/export', '/admin/accounting/history/export', '/admin/accounting/sales/export', '/admin/accounting/expenses/export']) {
  const response = await fetch(new URL(route, base), { redirect: 'manual' });
  const body = await response.text();
  if (response.status !== 401 || secrets.some((value) => body.includes(value))) {
    failures += 1;
    console.log(`FAIL export ${route} status=${response.status}`);
  }
}
for (const route of routes) {
  for (const [kind, headers] of [['page', {}], ['data', { RSC: '1' }]]) {
    let response = await fetch(new URL(route, base), { headers, redirect: 'manual' });
    let body = await response.text();
    // Next.js answers a bare data request by redirecting to the SAME page with
    // an _rsc marker. Follow that hop, or the page itself is never tested.
    const samePage = redirectTarget(response);
    if (samePage?.pathname === route && samePage.searchParams.has('_rsc')) {
      response = await fetch(samePage, { headers, redirect: 'manual' });
      body += await response.text();
    }
    const leaked = secrets.filter((value) => body.includes(value)).length;
    const target = redirectTarget(response);
    const refused = target ? target.origin === base.origin && target.pathname === '/admin/login' : body.includes('NEXT_REDIRECT') && body.includes('/admin/login');
    const ok = leaked === 0 && refused && response.status < 500;
    if (!ok) failures += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${kind} ${route} status=${response.status} bytes=${body.length} leaked=${leaked}`);
  }
}
console.log(failures ? `${failures} admin responses failed.` : `All ${routes.length} admin pages refuse visitors who are not signed in.`);
process.exitCode = failures ? 1 : 0;
