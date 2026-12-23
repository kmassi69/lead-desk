// The production server (AWS Lambda) runs in UTC, so test in UTC.
process.env.TZ = 'UTC';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, migrate } from '../server/db.js';
import { runDigest } from '../server/lib/digest.js';

test('digest covers the whole IST day, including just after midnight', async () => {
  const db = openDb();
  migrate(db);
  const add = db.prepare('INSERT INTO leads (name, email, message, created_at) VALUES (?, ?, ?, ?)');
  const lead = (name, utc) => add.run(name, 'a@mail.example', 'Hi', utc);
  lead('previous day 23:59 IST', '2026-03-09T18:29:59.999Z');
  lead('00:00 IST', '2026-03-09T18:30:00.000Z');
  lead('02:00 IST', '2026-03-09T20:30:00.000Z');
  lead('23:59 IST', '2026-03-10T18:29:59.999Z');
  lead('next day 00:00 IST', '2026-03-10T18:30:00.000Z');

  // 9:00 AM IST on 11 March.
  const result = await runDigest(db, { send: async () => {} }, new Date('2026-03-11T03:30:00Z'));

  assert.equal(result.date, '2026-03-10');
  assert.equal(result.count, 3);
});