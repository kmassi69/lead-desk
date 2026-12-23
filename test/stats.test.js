process.env.TZ = 'UTC';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('"Leads today" is the same on every API copy', async (t) => {
  const first = await startTestServer();
  const second = await startTestServer({ db: first.db });
  t.after(() => Promise.all([first.close(), second.close()]));

  await first.request('/api/leads', { method: 'POST', body: { name: 'A', email: 'a@mail.example', message: 'Hi' } });

  assert.equal((await second.request('/api/stats')).body.leadsToday, 1);
});

test('"Leads today" follows the IST day', async (t) => {
  // 10:00 AM IST on 10 March.
  const server = await startTestServer({ clock: () => new Date('2026-03-10T04:30:00Z') });
  t.after(server.close);
  const add = server.db.prepare('INSERT INTO leads (name, email, message, created_at) VALUES (?, ?, ?, ?)');
  add.run('yesterday', 'a@mail.example', 'Hi', '2026-03-09T18:29:59.999Z');
  add.run('just after midnight', 'b@mail.example', 'Hi', '2026-03-09T18:30:00.000Z');
  add.run('this morning', 'c@mail.example', 'Hi', '2026-03-10T04:00:00.000Z');

  assert.equal((await server.request('/api/stats')).body.leadsToday, 2);
});