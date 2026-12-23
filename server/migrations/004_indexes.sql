-- Without this, counting a lead's notes scans the whole notes table.
CREATE INDEX IF NOT EXISTS notes_lead_id ON notes (lead_id);