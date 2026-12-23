import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, migrate } from '../server/db.js';

const root = fileURLToPath(new URL('..', import.meta.url));

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'lead-desk-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('notes written before the content column keep their text', (t) => {
  const oldMigrations = tempDir(t);
  for (const file of ['001_init.sql', '002_notes.sql']) {
    copyFileSync(join(root, 'server/migrations', file), join(oldMigrations, file));
  }
  const db = openDb();
  migrate(db, oldMigrations);
  db.exec(`
    INSERT INTO users VALUES (1, 'A', 'a@test.example', 'admin', 'sales');
    INSERT INTO leads (id, name, email, message) VALUES (1, 'L', 'l@mail.example', 'Hi');
    INSERT INTO notes (lead_id, author_id, body) VALUES (1, 1, 'Called them');
  `);

  migrate(db);

  assert.equal(db.prepare('SELECT content FROM notes').get().content, 'Called them');
});

test('seeded notes have text', (t) => {
  const path = join(tempDir(t), 'seed.db');
  execFileSync(process.execPath, ['server/seed.js'], { cwd: root, env: { ...process.env, DB_PATH: path }, stdio: 'ignore' });
  const db = openDb(path);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM notes WHERE content IS NULL').get();
  db.close();

  assert.equal(n, 0);
});