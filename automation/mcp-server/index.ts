import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

import { summarizePlaywrightJson } from './analysis/playwright-results-analysis.ts';
import { summarizeK6Results } from './analysis/k6-results-analysis.ts';

const execFileAsync = promisify(execFile);
const TEST_PORT = process.env.TEST_PORT ?? '3000';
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

//Run k6 load tests and return results summary as JSON
server.registerTool(
  'run_k6_test',
  {
    description:
      'Runs a k6 performance test script with specified Virtual Users (VU) and iterations.',
    inputSchema: {
      vu: z.number().int().min(1).describe('Number of Virtual Users to run'),
      iterations: z
        .number()
        .int()
        .min(1)
        .describe('Number of iterations for each virtual user to execute'),
      targetPath: z
        .string()
        .min(1)
        .default('./tests/performance/')
        .describe(
          "Path to a specific k6 script or directory of scripts. Defaults to './tests/performance/'",
        ),
    },
  },
  async ({ vu, iterations, targetPath }) => {
    try {
      const K6_RESULTS_DIR = path.resolve(process.cwd(), 'k6_results');
      //sort script array so that test execution is deterministic
      const k6_scripts: Array<string> = getK6ScriptsInPath(targetPath).sort();
      fs.mkdirSync(K6_RESULTS_DIR, { recursive: true });
      const content: Array<{ type: 'text'; text: string }> = [];

      for (const k6_script of k6_scripts) {
        const scriptBaseName = path.basename(k6_script, '.k6.js');
        const summaryPath = path.join(K6_RESULTS_DIR, `${scriptBaseName}-summary.json`);

        const args = [
          'run',
          '--quiet',
          '--summary-export',
          summaryPath,
          '-e',
          `VU=${vu}`,
          '-e',
          `ITERATIONS_PER_VU=${iterations}`,
          k6_script,
        ];

        let exitCode = 0;
        try {
          await execFileAsync('k6', args);
        } catch (error: unknown) {
          const err = error as { code?: number };
          // Exit code 99 means a k6 threshold failed, but the JSON report was still written
          if (err.code === 99 && fs.existsSync(summaryPath)) {
            exitCode = 99;
          } else {
            throw error;
          }
        }

        const analysis = summarizeK6Results(summaryPath);
        content.push({
          type: 'text',
          text: JSON.stringify(
            { script: path.basename(k6_script), exitCode, ...analysis },
            null,
            2,
          ),
        });
      }

      return { content };
    } catch (error: unknown) {
      const err = error as { stdout?: string; stderr?: string; message?: string };
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `k6 execution failed:\n${err.stderr || err.stdout || err.message}`,
          },
        ],
      };
    }
  },
);

function getK6ScriptsInPath(targetPath: string): string[] {
  const stats = fs.statSync(targetPath);

  if (stats.isFile()) {
    return [targetPath];
  }

  if (stats.isDirectory()) {
    return fs
      .readdirSync(targetPath)
      .filter((file) => file.endsWith('.k6.js')) // Adjust extension filter as needed
      .map((file) => path.join(targetPath, file));
  }

  return [];
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('MCP Server failed to start:', err);
  process.exit(1);
});
