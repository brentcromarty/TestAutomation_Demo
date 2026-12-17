import { describe, expect, test } from '@jest/globals';

import { summarizePlaywrightJson } from '../../automation/mcp-server/analysis/playwright-results-analysis';

describe('Playwright results analysis', () => {
  test('summarizes stats and collects failures from nested suites', () => {
    const report = {
      stats: {
        expected: 7,
        unexpected: 2,
        skipped: 1,
        duration: 1234.6,
      },
      suites: [
        {
          specs: [
            {
              title: 'filters incidents',
              file: 'tests/e2e/filter-incidents.e2e.spec.ts',
              tests: [
                {
                  status: 'unexpected',
                  results: [{ error: { message: '\u001b[31mAssertion failed\u001b[39m' } }],
                },
              ],
            },
          ],
          suites: [
            {
              specs: [
                {
                  title: 'nested login test',
                  file: 'tests/e2e/login-logout.e2e.spec.ts',
                  tests: [{ status: 'unexpected', results: [] }],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(JSON.parse(summarizePlaywrightJson(JSON.stringify(report)))).toEqual({
      passed: 7,
      failed: 2,
      skipped: 1,
      durationMs: 1235,
      failures: [
        {
          title: 'filters incidents',
          file: 'tests/e2e/filter-incidents.e2e.spec.ts',
          error: 'Assertion failed',
        },
        {
          title: 'nested login test',
          file: 'tests/e2e/login-logout.e2e.spec.ts',
          error: 'Unknown error',
        },
      ],
    });
  });

  test('returns the original text when the report is invalid JSON', () => {
    const invalidReport = 'not JSON';

    expect(summarizePlaywrightJson(invalidReport)).toBe(invalidReport);
  });
});
