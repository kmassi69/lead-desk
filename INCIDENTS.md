## 0. npm test did not run
- Found: ran the README's test command on the untouched clone; got MODULE_NOT_FOUND.
- Cause: on Node 22, `node --test test/` treats test/ as a file, not a folder.
- Fix: changed the script to `node --test test/*.test.js`.

## 1. Late-night leads missing from the summary
- Found: in digest.js, the end time had +05:30 but the start time did not.
- Cause: Lambda's clock is UTC, so the day started at 05:30 IST and leads from 00:00 to 05:29 were skipped.
- Why it worked locally: a laptop set to IST reads the time correctly.
- Fix: added +05:30 to the start time.
- Test: digest.test.js runs in UTC and checks both edges of the day.
- Follow-up: check leads missed by earlier summaries.

## 2. "Leads today" drops to zero
- Found: the count was a variable in app.js; the README says Lambda runs several copies.
- Cause: each copy kept its own count, and new copies started at 0.
- Why it worked locally: a laptop runs one long-lived copy.
- Fix: count today's leads (IST day) from the database.
- Test: stats.test.js uses two app copies on one database and checks the IST day.

## 3. The leads list is slow
- Found: the list route queried the database inside a loop.
- Cause: two extra queries per lead, each about 10 ms in production.
- Fix: one query with a join and a count subquery, plus an index on notes.lead_id.
- Test: list-performance.test.js requires 2 queries for 50 leads (it was 102).

## 4. A sales manager can see Accounts leads
- Found: compared access.js with its own comment, then checked every route that reads a lead.
- Cause: managers had no team filter, and the by-ID routes had no access check.
- Fix: filter managers by team; both by-ID routes now use the same rule and return 404.
- Test: access.test.js.
- Limit: there is no login, so the x-user-id header is trusted.

## 5. Notes show up empty
- Found: the API reads notes.content, so I checked the migration that fills it.
- Cause: 003 used `WHERE content IS NOT NULL`, so nothing was copied. seed.js also only wrote body.
- Fix: new migration 005 copies the text; seed.js writes both columns. 003 is unchanged. No data was lost.
- Test: notes-migration.test.js.

## 6. Duplicate leads and thank-you emails
- Found: the server stored submission_id but never checked it.
- Cause: a second tap was a second request, with its own lead and email.
- Fix: unique index (migration 006); save first and email only if the lead is new. A code check alone could let two simultaneous requests through.
- Behaviour change: if the email fails, the lead is kept and the error is logged; the email is not retried.
- Existing duplicates: left for the sales team to review.
- Test: duplicates.test.js.