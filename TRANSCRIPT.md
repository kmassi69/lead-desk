# AI-Assisted Development Transcript
## Project: Lead Desk – Debugging and Incident Resolution

**Project:** Lead Desk  
**Repository:** https://github.com/kmassi69/lead-desk  
**Developer:** Masiuddin Khan  
**AI Assistant:** ChatGPT  
**Purpose:** Codebase understanding, debugging, root-cause analysis, regression testing, and documentation.

> **Transcript note:** This is a reconstructed summary of the actual AI-assisted debugging workflow, not a verbatim export of every chat message. The prompts and responses below represent the documented investigation and technical reasoning.

---

## Session 1: Understanding the Existing Codebase

**Developer:**

I have taken over an existing application called Lead Desk. It uses React, Node.js, Express and SQLite.

The application collects website enquiries, displays leads to a sales team and generates daily email summaries.

There are six reported issues. I need to identify the actual root causes, implement minimal fixes, write regression tests and document everything in INCIDENTS.md.

I want to understand the existing architecture before making changes. Help me approach this systematically without unnecessarily rewriting existing code.

**AI Assistant:**

Start by understanding the application structure and following the data flow.

I recommend investigating:

1. Backend API routes and controllers.
2. SQLite database schema and migrations.
3. Lead creation and submission flow.
4. Daily digest generation and date calculations.
5. Frontend API calls and dashboard counters.
6. Existing tests and test configuration.

Avoid changing multiple areas simultaneously. Reproduce each issue, identify its root cause, then make a targeted fix and add a regression test.

**Developer:**

I want to prioritize finding the real cause instead of applying workarounds. I'll inspect the relevant files and compare local behaviour with production assumptions.

---

## Session 2: Debugging the Daily Summary Timezone Bug

**Developer:**

One reported issue:

"Leads that come in late at night are missing from the next morning's summary."

I investigated the digest generation logic and found something suspicious in `digest.js`.

The end boundary has a `+05:30` offset, but the start boundary doesn't.

Could this explain why leads are missing?

**AI Assistant:**

Yes. This is a timezone-boundary inconsistency.

The important detail is that JavaScript date calculations and server environments can behave differently depending on whether dates are interpreted as UTC or local time.

If the start boundary is calculated using UTC midnight while the end boundary uses Indian Standard Time, the query covers an inconsistent date range.

Since IST is UTC+05:30, the beginning of an IST calendar day corresponds to the previous UTC evening.

As a result, leads created between 00:00 and 05:29 IST can fall outside the intended reporting window.

**Developer:**

The application runs locally but the production environment uses a UTC-based Lambda runtime.

So the same date calculation can behave differently between my laptop and production.

I want the reporting window to consistently represent an IST calendar day.

**AI Assistant:**

The minimal solution is to make both boundaries use the same explicit timezone offset.

Update the start and end boundaries consistently rather than relying on the machine's local timezone.

Then add a regression test that runs in a UTC environment and checks leads around both day boundaries.

The test should verify that:
- A lead just after IST midnight is included.
- A lead just before the next IST midnight is included.
- A lead outside the reporting window is excluded.

**Developer:**

I applied the timezone correction in `digest.js` and added boundary-focused tests in `digest.test.js`.

I also checked the test execution environment to make sure the test doesn't accidentally pass because of my laptop's timezone.

**AI Assistant:**

That's the right approach. A regression test should reproduce the production conditions rather than simply confirm the behaviour on one developer machine.

---

## Session 3: Debugging the Node.js Test Environment

**Developer:**

I encountered another problem while running the tests.

The test command fails with `MODULE_NOT_FOUND` under Node.js 22.

I need to understand whether this is an application bug or a test-runner configuration issue.

**AI Assistant:**

First, inspect the existing `package.json` test script and check how test files are being discovered.

Node.js provides a built-in test runner through `node --test`.

A test script that relies on an incompatible or incorrectly configured test-file pattern can fail before the actual tests execute.

Try using:

`node --test test/*.test.js`

This avoids introducing an unnecessary testing dependency.

**Developer:**

I updated the test script and reran the tests.

The test runner now discovers the files correctly, and four tests pass.

This was useful because the original failure was related to test execution rather than the application logic itself.

**AI Assistant:**

Good distinction. Document environment and test-runner issues separately from application incidents. It makes the investigation easier to review.

---

## Session 4: Regression Testing and Verification Strategy

**Developer:**

For the remaining reported problems, I want every fix to have a test that fails before the change and passes afterward.

I don't want tests that only check whether a function executes successfully.

What should I focus on?

**AI Assistant:**

Use behaviour-based regression tests.

For each incident:

1. Reproduce the reported behaviour.
2. Identify the underlying cause.
3. Write a test that captures the incorrect behaviour.
4. Apply the smallest reasonable fix.
5. Run the test again.
6. Run the complete existing test suite.

Pay particular attention to production-only behaviour, database persistence, access-control boundaries, duplicate submissions and query performance.

Avoid tests that merely repeat implementation details.

**Developer:**

I also want the code changes to remain readable and easy to review.

I will avoid unnecessary dependencies and broad refactoring unless the root cause requires it.

---

## Session 5: Incident Documentation

**Developer:**

The assignment requires `INCIDENTS.md`.

I want the documentation to explain not just what changed but how I reached the conclusion.

**AI Assistant:**

For each incident, document four things:

- **Investigation:** What you inspected and how you reproduced the problem.
- **Root cause:** The actual technical reason for the behaviour.
- **Fix:** What changed and why that change addresses the cause.
- **Regression test:** How the test verifies the corrected behaviour.

Keep the explanation specific to the code. Avoid claiming that an issue is fixed until the corresponding test and verification have been completed.

**Developer:**

My goal is to leave the application in a state where another developer can understand the original issue, reproduce the reasoning and verify the fix without needing to ask me.

---

## Overall Reflection

I used AI as a technical assistant throughout the debugging process.

Rather than asking AI to rewrite the application, I used it to:

- Understand unfamiliar parts of an existing codebase.
- Investigate timezone and environment-specific behaviour.
- Reason through potential root causes.
- Identify relevant edge cases.
- Improve regression-test coverage.
- Troubleshoot Node.js test execution.
- Structure technical incident documentation.

I remained responsible for inspecting the repository, implementing changes, running tests and verifying the results.

**My approach:** Investigate → Reproduce → Identify Root Cause → Fix → Test → Document.

The objective was not simply to make the reported symptoms disappear, but to fix the underlying problems with minimal, maintainable changes.