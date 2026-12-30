/**
 * Signs in to a running LOCAL server as a temporary admin, editor and cashier,
 * opens every admin page as each, and checks who gets in. The temporary
 * accounts are removed at the end.
 *
 *   npm run build && npm run start      (in one terminal)
 *   npm run test:role-access            (in another)
 */
import 'dotenv/config';
import { createHmac, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import mariadb from 'mariadb';
import { isLocalDatabase, parseDatabaseUrl } from '../src/lib/db-url.ts';
import { getAuthSecret } from '../src/lib/auth-secret.ts';
import { ADMIN_SESSION_COOKIE } from '../src/lib/admin-session-cookie.ts';
import { canAccess, landingPage, permissionsFor } from '../src/lib/permissions.ts';

const base = new URL(process.env.QA_BASE_URL ?? 'http://127.0.0.1:3000');
const db = parseDatabaseUrl();
if (!isLocalDatabase(base.hostname) || !isLocalDatabase(db.host)) {
  throw new Error('This check only runs against a local server and a local database.');
}
const connection = await mariadb.createConnection({ ...db, allowPublicKeyRetrieval: true });
const run = randomUUID().slice(0, 8);
const cashierPermissions = ['accounting.record', 'accounting.close', 'accounting.reports'];
const people = [
  { name: 'admin', role: 'ADMIN', staffRole: null },
  { name: 'editor', role: 'EDITOR', staffRole: null },
  { name: 'cashier', role: 'EDITOR', staffRole: { permissions: cashierPermissions } },
].map((person) => ({ ...person, id: `qa-${run}-${person.name}`, permissions: permissionsFor(person) }));
const roleId = `qa-${run}`;

const root = new URL('../src/app/admin/(dashboard)/', import.meta.url);
const pages = readdirSync(root, { recursive: true }).map((file) => String(file).replaceAll('\\', '/'))
  .filter((file) => /(^|\/)page\.tsx$/.test(file) && !file.includes('['))
  .map((file) => ({
    route: `/admin/${file.replace(/\/?page\.tsx$/, '')}`.replace(/\/$/, ''),
    needed: readFileSync(new URL(file, root), 'utf8').match(/requireAdminSession\("([\w.]+)"\)/)?.[1],
  }));
const exports = readdirSync(root, { recursive: true }).map((file) => String(file).replaceAll('\\', '/'))
  .filter((file) => file.endsWith('route.ts') && !file.includes('['))
  .map((file) => ({
    route: `/admin/${file.replace('/route.ts', '')}`,
    needed: readFileSync(new URL(file, root), 'utf8').match(/canAccess\(session, "([\w.]+)"\)/)[1],
  }));

let failures = 0;
const check = (ok, text) => { if (!ok) { failures += 1; console.log(`FAIL ${text}`); } };
try {
  await connection.query('INSERT INTO staff_roles (id, name, permissions, updatedAt) VALUES (?, ?, ?, NOW(3))', [roleId, `QA ${run}`, JSON.stringify(cashierPermissions)]);
  for (const person of people) {
    await connection.query('INSERT INTO AdminUser (id, name, email, passwordHash, role, staffRoleId, active, updatedAt) VALUES (?, ?, ?, ?, ?, ?, 1, NOW(3))',
      [person.id, `QA ${person.name}`, `${person.id}@example.invalid`, 'not-a-password', person.role, person.staffRole ? roleId : null]);
    await connection.query('INSERT INTO admin_sessions (id, userId, expiresAt) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 1 HOUR))', [person.id, person.id]);
  }
  await Promise.all(people.map(async (person) => {
    const cookie = `${ADMIN_SESSION_COOKIE}=${person.id}.${createHmac('sha256', getAuthSecret()).update(person.id).digest('hex')}`;
    const get = (route) => fetch(new URL(route, base), { headers: { cookie }, redirect: 'manual' });
    let opened = 0;
    for (const { route, needed } of pages) {
      const response = await get(route);
      const body = await response.text();
      const target = response.headers.get('location') ?? body.match(/NEXT_REDIRECT;\w+;([^;]+);/)?.[1];
      const allowed = !needed || canAccess(person, needed);
      check(response.status < 500, `${person.name} ${route} status=${response.status}`);
      if (allowed) { check(!target || target !== landingPage(person) , `${person.name} was sent away from ${route} to ${target}`); opened += 1; }
      else check(target && new URL(target, base).pathname === landingPage(person), `${person.name} ${route} went to ${target ?? 'the page'}`);
    }
    for (const { route, needed } of exports) {
      const response = await get(route);
      await response.text();
      check(response.status === (canAccess(person, needed) ? 200 : 403), `${person.name} ${route} status=${response.status}`);
    }
    console.log(`${person.name}: may open ${opened} of ${pages.length} pages, starts at ${landingPage(person)}`);
  }));
} finally {
  await connection.query('DELETE FROM AdminUser WHERE id LIKE ?', [`qa-${run}-%`]);
  await connection.query('DELETE FROM staff_roles WHERE id = ?', [roleId]);
  await connection.end();
}
console.log(failures ? `${failures} role checks failed.` : 'Every role sees only its own pages.');
process.exitCode = failures ? 1 : 0;
