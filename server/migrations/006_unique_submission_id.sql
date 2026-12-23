-- Keep every existing lead; clear the id on repeats so the unique index can be built.
UPDATE leads SET submission_id = NULL
WHERE submission_id IS NOT NULL
  AND id NOT IN (SELECT MIN(id) FROM leads WHERE submission_id IS NOT NULL GROUP BY submission_id);

CREATE UNIQUE INDEX IF NOT EXISTS leads_submission_id ON leads (submission_id);
