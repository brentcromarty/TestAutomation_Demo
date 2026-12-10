# Service Status & Incident Tracker — Test Automation Demo

An end-to-end (E2E) and REST API test automation suite built with Playwright and TypeScript, validating a lightweight Node.js / Express / SQLite incident tracking service—complete with a custom Model Context Protocol (MCP) server and GitHub Copilot Agent triage workflow.

The lightweight Node.js/Express/SQLite service and web UI were scaffolded using GitHub Copilot to serve as a realistic, stateful System Under Test (SUT) for demonstrating API/E2E automation, CI/CD gates, and MCP-based agentic QA workflows.

## Architecture & Key Features

- API & UI Test Coverage: Combines fast backend REST API validation (tests/api) with browser-based E2E user workflows (tests/e2e).
- Page Object Model (POM): Encapsulates UI locators and page interactions in dedicated modules (tests/page_objects) for maintainability.
- Authentication State Reuse: Uses a Playwright setup project (tests/setup/auth.setup.ts) to authenticate once and persist session state (storageState), isolating unauthenticated flows (such as login/logout) from authenticated feature tests.
- Deterministic Test Database: Automatically spins up the Express server on port 3000 backed by a SQLite database (./data/incidents.db) seeded with baseline coverage across all incident statuses and severities.
- Agentic QA & MCP Server Integration: Exposes test execution, read-only SQLite inspection, and baseline database resets as structured MCP tools (src/mcp-server/index.ts) consumed by a reusable Copilot Agent workflow (.github/prompts/triage-failures.prompt.md).
- CI/CD & Code Quality: Configured with GitHub Actions to run automated formatting checks and headless Chromium tests on pushes and pull requests, uploading HTML reports and failure traces as artifacts.

## Tech Stack

- Test Framework: Playwright (@playwright/test), TypeScript
- Application Under Test: Node.js, Express, SQLite (better-sqlite3)
- Agentic Tooling: Model Context Protocol SDK (@modelcontextprotocol/sdk), Zod, GitHub Copilot Agent Mode
- Code Quality & CI: Prettier, GitHub Actions

## Project Structure

```text
├── src/
│   ├── mcp-server/             # Custom MCP server exposing Playwright & SQLite tools
│   └── ...                     # Express REST API & SQLite backend service
├── tests/
│   ├── api/                    # Backend REST API test specs
│   ├── e2e/                    # End-to-end browser test specs
│   ├── page_objects/           # Page Object Model classes
│   └── setup/                  # Authentication setup scripts
├── .github/
│   ├── prompts/                # Reusable Copilot Agent QA workflows
│   └── workflows/              # GitHub Actions CI pipeline
├── .vscode/
│   └── mcp.json                # VS Code MCP server configuration
├── playwright.config.ts        # Playwright projects, webServer, and reporter config
└── package.json
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm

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

## Agentic QA & MCP Server

To reduce repetitive debugging and environment-management friction, this repository includes a local stdio MCP server (`src/mcp-server/index.ts`) wired into VS Code via `.vscode/mcp.json`.

### Exposed MCP Tools

- `run_playwright_tests`: Executes targeted Playwright API or E2E suites with JSON reporting and returns structured pass/fail summaries and stripped failure traces.
- `query_test_incidents`: Connects to `data/incidents.db` in read-only mode to verify backend SQLite state by status or severity during failure investigation.
- `reset_test_db`: Invokes `POST /api/test/reset` on the local service to restore deterministic baseline seed data between runs.

### Running the Triage Agent

1. Open the repository in VS Code, open `.vscode/mcp.json` (or run **MCP: List Servers** from the Command Palette), and click **Start** on `test-automation-demo`.
2. Open **GitHub Copilot Chat** and switch the mode dropdown to **Agent**.
3. Run `/triage-failures` (defined in `.github/prompts/triage-failures.prompt.md`) to check service availability, execute the target suite, inspect SQLite state on any failure, propose test-layer fixes, and reset the database to baseline.

## Code Formatting

This repository enforces consistent formatting with Prettier:

```bash
# Check formatting
npm run format:check

# Auto-format files
npm run format
```
