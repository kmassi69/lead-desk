import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, migrate } from '../server/db.js';
import { createApp } from '../server/app.js';
import { startTestServer } from './helpers.js';

const enquiry = { name: 'A', email: 'a@mail.example', message: 'Hi', submission_id: 'abc-123' };
const count = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

test('tapping Send twice creates one lead and one email, even across API copies', async (t) => {
  const first = await startTestServer();
  const second = await startTestServer({ db: first.db });
  t.after(() => Promise.all([first.close(), second.close()]));

  const responses = await Promise.all(
    [first, second].map((server) => server.request('/api/leads', { method: 'POST', body: enquiry })),
  );

  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 201]);
  assert.equal(responses[0].body.id, responses[1].body.id);
  assert.equal(count(first.db, 'leads'), 1);
  assert.equal(count(first.db, 'outbox'), 1);
});

test('enquiries without a submission id are never merged', async (t) => {
  const server = await startTestServer();
  t.after(server.close);
  for (const submission_id of [undefined, undefined, '', '']) {
    const res = await server.request('/api/leads', { method: 'POST', body: { ...enquiry, submission_id } });
    assert.equal(res.status, 201);
  }
});

test('the lead is kept if the thank-you email fails', async (t) => {
  const db = openDb();
  migrate(db);
  t.mock.method(console, 'error', () => {});
  const mailer = { send: async () => { throw new Error('provider down'); } };
  const server = createApp({ db, mailer }).listen(0);
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/leads`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(enquiry),
  });

  assert.equal(res.status, 201);
  assert.equal(count(db, 'leads'), 1);
});

test('the migration works on a database that already has duplicates, and keeps every lead', (t) => {
  const migrations = fileURLToPath(new URL('../server/migrations', import.meta.url));
  const alreadyApplied = mkdtempSync(join(tmpdir(), 'lead-desk-'));
  t.after(() => rmSync(alreadyApplied, { recursive: true, force: true }));
  for (const file of readdirSync(migrations).filter((f) => /^00[123]_/.test(f))) {
    copyFileSync(join(migrations, file), join(alreadyApplied, file));
  }
  const db = openDb();
  migrate(db, alreadyApplied);
  const add = db.prepare("INSERT INTO leads (name, email, message, submission_id) VALUES ('A', 'a@mail.example', 'Hi', ?)");
  add.run('abc-123');
  add.run('abc-123');

  migrate(db);

  assert.equal(count(db, 'leads'), 2);
});