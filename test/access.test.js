import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

async function setup(t) {
  const server = await startTestServer();
  t.after(server.close);
  addUser(server.db, { id: 1, role: 'admin', team: 'sales' });
  addUser(server.db, { id: 2, role: 'manager', team: 'sales' });
  addUser(server.db, { id: 4, role: 'member', team: 'sales' });
  const add = server.db.prepare('INSERT INTO leads (id, name, email, message, team) VALUES (?, ?, ?, ?, ?)');
  add.run(1, 'Sales lead', 'a@mail.example', 'Hi', 'sales');
  add.run(2, 'Accounts lead', 'b@mail.example', 'Hi', 'accounts');
  return server;
}

const names = (res) => res.body.map((lead) => lead.name).sort();

test('a manager lists only their own team; an admin lists everything', async (t) => {
  const server = await setup(t);
  assert.deepEqual(names(await server.request('/api/leads', { userId: 2 })), ['Sales lead']);
  assert.deepEqual(names(await server.request('/api/leads', { userId: 1 })), ['Accounts lead', 'Sales lead']);
});

test("another team's lead cannot be opened or annotated by id", async (t) => {
  const server = await setup(t);
  for (const userId of [2, 4]) {
    assert.equal((await server.request('/api/leads/2', { userId })).status, 404);
    const note = { method: 'POST', userId, body: { text: 'x' } };
    assert.equal((await server.request('/api/leads/2/notes', note)).status, 404);
    assert.equal((await server.request('/api/leads/1', { userId })).status, 200);
  }
  assert.equal(server.db.prepare('SELECT COUNT(*) AS n FROM notes').get().n, 0);
});

test('a member cannot open a lead assigned to a colleague', async (t) => {
  const server = await setup(t);
  server.db.prepare('UPDATE leads SET owner_id = 2 WHERE id = 1').run();
  assert.equal((await server.request('/api/leads/1', { userId: 4 })).status, 404);
});