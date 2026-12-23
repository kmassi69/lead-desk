import express from 'express';
import { createMailer } from './lib/mailer.js';
import { leadScope } from './lib/access.js';
import { runDigest, digestWindow } from './lib/digest.js';
const TEAMS = ['sales', 'accounts'];

export function createApp({ db, mailer = createMailer(db), clock = () => new Date() } = {}) {
  const app = express();
  app.use(express.json());

 

  function currentUser(req) {
    const id = Number(req.get('x-user-id'));
    if (!id) return null;
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
  }

  function requireUser(req, res, next) {
    const user = currentUser(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    req.user = user;
    next();
  }

  // The lead with this id, or undefined if it does not exist or the user may not see it.
  function findVisibleLead(user, id) {
    const scope = leadScope(user);
    return db.prepare(`SELECT * FROM leads WHERE id = ? AND ${scope.where}`).get(Number(id), ...scope.params);
  }

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.get('/api/users', (req, res) => {
    res.json(db.prepare('SELECT id, name, role, team FROM users ORDER BY id').all());
  });

  // Public enquiry form.
  app.post('/api/leads', async (req, res) => {
    const { name, email, phone, message, team, submission_id } = req.body ?? {};
    if (!name?.trim() || !email?.includes('@') || !message?.trim()) {
      return res.status(400).json({ error: 'Name, a valid email and a message are required' });
    }
    const leadTeam = TEAMS.includes(team) ? team : 'sales';

        // Only a non-empty string identifies a submission. NULLs never conflict.
    const submissionId = typeof submission_id === 'string' && submission_id ? submission_id : null;

    // Save first. The unique index lets only one of two simultaneous requests insert.
    const result = db
      .prepare(
        `INSERT INTO leads (name, email, phone, message, team, submission_id) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (submission_id) DO NOTHING`,
      )
      .run(name.trim(), email.trim(), phone ?? null, message.trim(), leadTeam, submissionId);

    if (result.changes === 0) {
      const { id } = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(submissionId);
      return res.status(200).json({ id });
    }
    const id = Number(result.lastInsertRowid);

    // A mail failure must not fail the request: the lead is saved, and a retry would not send the email.
    try {
      await mailer.send({
        to: email.trim(),
        subject: 'Thanks for your enquiry',
        body: `Hi ${name.trim()}, thanks for getting in touch. Our ${leadTeam} team will reply shortly.`,
      });
    } catch (err) {
      console.error(`Thank-you email failed for lead ${id}:`, err.message);
    }

    res.status(201).json({ id });
  });

    // Counted from the database because several API copies run at once.
  app.get('/api/stats', (req, res) => {
    // digestWindow() returns the day before its argument, so pass tomorrow to get today.
    const { start, end } = digestWindow(new Date(clock().getTime() + 24 * 60 * 60 * 1000));
    const { leadsToday } = db
      .prepare('SELECT COUNT(*) AS leadsToday FROM leads WHERE created_at >= ? AND created_at <= ?')
      .get(start.toISOString(), end.toISOString());
    res.json({ leadsToday });
  });

  app.get('/api/leads', requireUser, (req, res) => {
    const scope = leadScope(req.user);
        // One query for the whole list: each extra query costs a network round trip.
    const rows = db
      .prepare(
        `SELECT leads.*, users.name AS owner_name,
                (SELECT COUNT(*) FROM notes WHERE notes.lead_id = leads.id) AS notes_count
         FROM leads LEFT JOIN users ON users.id = leads.owner_id
         WHERE ${scope.where}
         ORDER BY leads.created_at DESC`,
      )
      .all(...scope.params);

    res.json(rows);
  });

  app.get('/api/leads/:id', requireUser, (req, res) => {
    const lead = findVisibleLead(req.user, req.params.id);

    if (!lead) return res.status(404).json({ error: 'Lead not found' });

    const notes = db
      .prepare(
        `SELECT notes.id, notes.content AS text, notes.created_at, users.name AS author
         FROM notes JOIN users ON users.id = notes.author_id
         WHERE notes.lead_id = ? ORDER BY notes.created_at`,
      )
      .all(lead.id);

    res.json({ ...lead, notes });
  });

  app.post('/api/leads/:id/notes', requireUser, (req, res) => {
    const text = req.body?.text?.trim();
    if (!text) return res.status(400).json({ error: 'Note text is required' });
    const lead = findVisibleLead(req.user, req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });

    const result = db
      .prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, ?, ?, ?)')
      .run(lead.id, req.user.id, text, text);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  // Called by the scheduler every morning at 9:00 AM IST.
  app.post('/api/internal/digest', async (req, res) => {
    res.json(await runDigest(db, mailer, clock()));
  });

  return app;
}
