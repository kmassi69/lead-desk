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