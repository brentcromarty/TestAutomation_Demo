import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { spawn, type ChildProcess } from 'node:child_process';

const execFileAsync = promisify(execFile);
const TEST_PORT = process.env.TEST_PORT ?? '3000';
let managedServerProcess: ChildProcess | null = null;
const DB_PATH = path.resolve(process.cwd(), 'data/incidents.db');
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${TEST_PORT}`;

const server = new McpServer({
  name: 'test-automation-demo-mcp',
  version: '1.0.0',
});

//Run Playwright tests and return results summary as JSON
server.registerTool(
  'run_playwright_tests',
  {
    title: 'Run Playwright Tests',
    description: 'Run Playwright API or E2E tests and return structured pass/fail results.',
    inputSchema: {
      target: z
        .string()
        .optional()
        .describe(
          'Optional test directory or spec file (e.g.: "tests/api" or "tests/e2e/login-logout.e2e.spec")',
        ),
    },
  },
  async ({ target }) => {
    const args = ['playwright', 'test', '--reporter=json'];
    if (target) {
      args.push(target);
    }

    try {
      const { stdout } = await execFileAsync('npx', args, { maxBuffer: 10 * 1024 * 1024 });
      return { content: [{ type: 'text', text: summarizePlaywrightJson(stdout) }] };
    } catch (error: any) {
      // Playwright exits with code 1 when tests fail, but still outputs valid JSON to stdout
      if (error.stdout) {
        return { content: [{ type: 'text', text: summarizePlaywrightJson(error.stdout) }] };
      }
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to execute Playwright: ${error.message}` }],
      };
    }
  },
);

// Inspect SQLite incident database state (read-only)
server.registerTool(
  'query_test_incidents',
  {
    title: 'Query Test Incidents',
    description: 'Query incidents currently stored in ./data/incidents.db to verify backend state.',
    inputSchema: {
      status: z.enum(['Open', 'Investigating', 'Resolved']).optional(),
      severity: z.enum(['P1', 'P2', 'P3', 'P4']).optional(),
    },
  },
  async ({ status, severity }) => {
    if (!fs.existsSync(DB_PATH)) {
      return {
        content: [
          {
            type: 'text',
            text: 'Test database does not exist yet. Run a test suite first to initialize and seed it.',
          },
        ],
      };
    }

    const db = new Database(DB_PATH, { readonly: true });
    try {
      const conditions: string[] = [];
      const params: Record<string, string> = {};

      if (status) {
        conditions.push('status = @status');
        params.status = status;
      }
      if (severity) {
        conditions.push('severity = @severity');
        params.severity = severity;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db.prepare(`SELECT * FROM incidents ${whereClause} ORDER BY id ASC`).all(params);

      return {
        content: [
          { type: 'text', text: JSON.stringify({ count: rows.length, incidents: rows }, null, 2) },
        ],
      };
    } finally {
      db.close();
    }
  },
);

// Reset the incident database using the application's built-in reset endpoint
server.registerTool(
  'reset_test_db',
  {
    title: 'Reset Test Database',
    description:
      'Reset the test database back to the core default incidents by calling POST /api/test/reset.',
    inputSchema: {},
  },
  async () => {
    const BEARER_TOKEN = 'mock-token-responder';
    try {
      const response = await fetch(`${BASE_URL}/api/test/reset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${BEARER_TOKEN}`,
        },
      });

      const body = await response.text();

      if (!response.ok) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Reset endpoint returned HTTP ${response.status}: ${body}`,
            },
          ],
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: `Database reset successfully via POST ${BASE_URL}/api/test/reset (${response.status}): ${body}`,
          },
        ],
      };
    } catch (error: any) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Could not reach ${BASE_URL}/api/test/reset (${error.message}). Make sure the Express test server is running on port 3000.`,
          },
        ],
      };
    }
  },
);

function summarizePlaywrightJson(rawJson: string): string {
  try {
    const report = JSON.parse(rawJson);
    const stats = report.stats ?? {};
    const failures: Array<{ title: string; file: string; error: string }> = [];

    for (const suite of report.suites ?? []) {
      collectFailures(suite, failures);
    }

    return JSON.stringify(
      {
        passed: stats.expected ?? 0,
        failed: stats.unexpected ?? 0,
        skipped: stats.skipped ?? 0,
        durationMs: Math.round(stats.duration ?? 0),
        failures,
      },
      null,
      2,
    );
  } catch {
    return rawJson.slice(0, 4000);
  }
}

function collectFailures(
  suite: any,
  failures: Array<{ title: string; file: string; error: string }>,
) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      if (test.status === 'unexpected') {
        const lastResult = test.results?.[test.results.length - 1];
        failures.push({
          title: spec.title,
          file: spec.file,
          error: lastResult?.error?.message?.replace(/\u001b\[[0-9;]*m/g, '') ?? 'Unknown error',
        });
      }
    }
  }
  for (const child of suite.suites ?? []) {
    collectFailures(child, failures);
  }
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('MCP Server failed to start:', err);
  process.exit(1);
});
