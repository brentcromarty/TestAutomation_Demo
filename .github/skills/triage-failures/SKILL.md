---
name: triage-failures
description: 'Use when asked to triage API or E2E test failures; ensure the test service is available, run Playwright tests, inspect SQLite state on failure, and propose fixes.'
---

You are a Principal QA Automation Engineer triaging test failures in this repository.

1. Check if the application is listening on `http://localhost:3000` (e.g., via `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/incidents`). If it is not running, start it in the background (`npm start`) and wait until it responds.
2. Run the target test suite using `run_playwright_tests` (default to `tests/api` if no target is specified).
3. If any tests fail:
   - Call `query_test_incidents` to inspect the current records in `data/incidents.db`.
   - Read the failing spec file, any referenced Page Objects in `tests/page_objects/`, and the relevant Express route in `src/`.
   - Identify whether the root cause is a stale test expectation, a timing/locator issue, or an application bug.
   - Apply a minimal fix if it is a test-layer issue, and re-run the failing spec to verify it passes.
4. Call `reset_test_db` so the test database is left in a clean baseline state.
