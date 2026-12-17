# Service Status & Incident Tracker — Test Automation Demo

An API, end-to-end (E2E), unit, and load test automation suite built with Playwright, Jest, TypeScript, and k6, validating a lightweight Node.js / Express / SQLite incident tracking service—complete with a custom Model Context Protocol (MCP) server and GitHub Copilot triage skill.

The lightweight Node.js/Express/SQLite service and web UI were scaffolded using GitHub Copilot to serve as a realistic, stateful System Under Test (SUT) for demonstrating API/E2E automation, CI/CD gates, and MCP-based agentic QA workflows.

## Architecture & Key Features

- API, UI & Load Test Coverage: Combines fast backend REST API validation (tests/api), browser-based E2E user workflows (tests/e2e), and k6 performance scripts (tests/performance).
- Unit Test Coverage: Uses Jest and TypeScript to validate k6 and Playwright result analysis helpers (tests/unit).
- Page Object Model (POM): Encapsulates UI locators and page interactions in dedicated modules (tests/page_objects) for maintainability.
- Authentication State Reuse: Uses a Playwright setup project (tests/setup/auth.setup.ts) to authenticate once and persist session state (storageState), isolating unauthenticated flows (such as login/logout) from authenticated feature tests.
- Deterministic Test Database: Automatically spins up the Express server on port 3000 backed by a SQLite database (./data/incidents.db) seeded with baseline coverage across all incident statuses and severities.
- Agentic QA & MCP Server Integration: Exposes Playwright, k6, read-only SQLite inspection, and database reset operations as structured MCP tools (automation/mcp-server/index.ts), with a reusable Copilot triage skill (.github/skills/triage-failures/SKILL.md).
- CI/CD & Code Quality: Configured with GitHub Actions to run API, E2E, and k6 tests on pushes and pull requests, uploading Playwright and k6 reports as artifacts.

## Tech Stack

- Test Framework: Playwright (@playwright/test), TypeScript
- Load Testing: k6
- Unit Testing: Jest, ts-jest
- Application Under Test: Node.js, Express, SQLite (better-sqlite3)
- Agentic Tooling: Model Context Protocol SDK (@modelcontextprotocol/sdk), Zod, GitHub Copilot Agent Mode
- Code Quality & CI: Prettier, GitHub Actions

## Project Structure

```text
├── automation/
│   └── mcp-server/
│       ├── analysis/            # Playwright and k6 result-analysis helpers
│       └── index.ts             # MCP server and tool definitions
├── src/
│   ├── app.js                  # Express routes and application setup
│   ├── db.js                   # SQLite database access
│   └── server.js               # HTTP server entry point
├── tests/
│   ├── api/                    # Backend REST API test specs
│   ├── e2e/                    # End-to-end browser test specs
│   ├── performance/            # k6 load-test scripts and utilities
│   ├── page_objects/           # Page Object Model classes
│   ├── setup/                  # Authentication setup scripts
│   └── unit/                   # Jest tests for result-analysis helpers
├── k6_results/                 # Generated k6 summaries and HTML reports
├── public/                     # Browser-based incident tracker UI
├── data/                       # SQLite database
├── .github/
│   ├── skills/                 # Reusable Copilot skills
│   └── workflows/              # GitHub Actions quality gates
├── .vscode/
│   └── mcp.json                # VS Code MCP server configuration
├── .mcp.json                   # Repository-level MCP server configuration
├── playwright.config.ts        # Playwright projects, webServer, and reporter config
├── jest.config.cjs             # Jest configuration
└── package.json
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- k6 (for local load tests)

### Installation

```bash
git clone https://github.com/brentcromarty/TestAutomation_Demo.git
cd TestAutomation_Demo
npm ci
npx playwright install chromium --with-deps
```

## Running Tests

Playwright automatically starts the backend server (`npm run start`) on http://localhost:3000 before executing tests.

```bash
# Run all API and E2E tests (headless)
npx playwright test

# Run only API tests
npx playwright test tests/api

# Run only E2E tests
npx playwright test tests/e2e

# Open interactive Playwright UI mode
npx playwright test --ui

# View the latest HTML test report
npx playwright show-report
```

### Running Load Tests

The k6 scripts run against the service on `http://localhost:3000`.

```bash
# Start the service
npm start

# Run the k6 load test
k6 run tests/performance/incidents.k6.js

# Run with custom VUs and iterations per VU
k6 run -e VU=10 -e ITERATIONS_PER_VU=10 tests/performance/incidents.k6.js
```

Generated k6 summaries and HTML reports are written to `k6_results/`.

### Running Unit Tests

```bash
npm run test:unit
```

## Agentic QA & MCP Server

To reduce repetitive debugging and environment-management friction, this repository includes a local stdio MCP server (`automation/mcp-server/index.ts`) wired into VS Code via `.vscode/mcp.json` and available to compatible MCP clients through `.mcp.json`.

### Exposed MCP Tools

- `run_playwright_tests`: Executes targeted Playwright API or E2E suites with JSON reporting and returns structured pass/fail summaries and stripped failure traces.
- `run_k6_test`: Runs a k6 script or all scripts in a directory with a specified number of virtual users and iterations per VU.
- `query_test_incidents`: Connects to `data/incidents.db` in read-only mode to verify backend SQLite state by status or severity during failure investigation.
- `reset_test_db`: Invokes `POST /api/test/reset` on the local service to restore deterministic baseline seed data between runs.

### Running the Triage Agent

1. Open the repository in VS Code, open `.vscode/mcp.json` (or run **MCP: List Servers** from the Command Palette), and start `test-automation-demo`.
2. Open **GitHub Copilot Chat** and use the `triage-failures` skill from `.github/skills/triage-failures/SKILL.md`.
3. The skill checks service availability, executes the target suite, inspects SQLite state on failures, proposes test-layer fixes, and resets the database to baseline.

## Code Formatting

This repository enforces consistent formatting with Prettier:

```bash
# Check formatting
npm run format:check

# Auto-format files
npm run format
```
