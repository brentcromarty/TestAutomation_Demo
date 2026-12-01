# Service Status & Incident Tracker — Test Automation Framework

An end-to-end (E2E) and REST API test automation suite built with **Playwright** and **TypeScript**, validating a lightweight Node.js / Express / SQLite incident tracking service.

## Architecture & Key Features

- **API & UI Test Coverage:** Combines fast backend REST API validation (`tests/api`) with browser-based E2E user workflows (`tests/e2e`).
- **Page Object Model (POM):** Encapsulates UI locators and page interactions in dedicated modules (`tests/page_objects`) for maintainability.
- **Authentication State Reuse:** Uses a Playwright setup project (`tests/setup/auth.setup.ts`) to authenticate once and persist session state (`storageState`), isolating unauthenticated flows (such as login/logout) from authenticated feature tests.
- **Isolated Test Database:** Automatically spins up the Express server on a dedicated port (`3001`) backed by an isolated SQLite test database (`./data/test-incidents.db`) via Playwright's `webServer` configuration.
- **CI/CD & Code Quality:** Configured with GitHub Actions to run automated formatting checks and headless Chromium tests on pushes and pull requests, uploading HTML reports and failure traces as artifacts.

## Tech Stack

- **Test Framework:** Playwright (`@playwright/test`), TypeScript
- **Application Under Test:** Node.js, Express, SQLite (`better-sqlite3`)
- **Code Quality & CI:** Prettier, GitHub Actions

## Project Structure

```text
├── src/                        # Express REST API & SQLite backend service
├── tests/
│   ├── api/                    # Backend REST API test specs
│   ├── e2e/                    # End-to-end browser test specs
│   ├── page_objects/           # Page Object Model classes
│   └── setup/                  # Authentication setup scripts
├── .github/workflows/          # GitHub Actions CI pipeline
├── playwright.config.ts        # Playwright projects, webServer, and reporter config
└── package.json
```

## Getting Started

### Prerequisites

- **Node.js** (LTS recommended)
- **npm**

### Installation

```bash
git clone https://github.com<your-username>/<your-repo-name>.git
cd <your-repo-name>
npm ci
npx playwright install chromium --with-deps
```

## Running Tests

Playwright automatically starts the backend server (`npm run start`) on `http://localhost:3001` before executing tests.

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

## Code Formatting

This repository enforces consistent formatting with Prettier:

```bash
# Check formatting
npm run format:check

# Auto-format files
npm run format
```
