import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

// Every query is a network round trip in production, so count them.
function countQueries(db) {
  const counter = { total: 0 };
  const prepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = prepare(sql);
    for (const method of ['all', 'get', 'run']) {
      const original = statement[method].bind(statement);
      statement[method] = (...args) => {
        counter.total += 1;
        return original(...args);
      };
    }
    return statement;
  };
  return counter;
}

test('listing leads uses a fixed number of queries', async (t) => {
  const server = await startTestServer();
  t.after(server.close);
  const { db } = server;
  addUser(db, { id: 1, role: 'admin', team: 'sales' });
  const addLead = db.prepare('INSERT INTO leads (name, email, message, owner_id) VALUES (?, ?, ?, 1)');
  const addNote = db.prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, 1, ?, ?)');
  for (let i = 0; i < 50; i++) {
    const { lastInsertRowid } = addLead.run(`Lead ${i}`, 'a@mail.example', 'Hi');
    addNote.run(lastInsertRowid, 'note', 'note');
  }
  const queries = countQueries(db);

  const res = await server.request('/api/leads', { userId: 1 });

  assert.equal(res.body.length, 50);
  assert.equal(res.body[0].owner_name, 'User 1');
  assert.equal(res.body[0].notes_count, 1);
  assert.equal(queries.total, 2); // the signed-in user, then the list
});