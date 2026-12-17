import { describe, expect, test } from '@jest/globals';

import {
  getFailedChecks,
  getFailedThresholds,
} from '../../automation/mcp-server/analysis/k6-results-analysis';
import type { K6SummaryReport } from '../../automation/mcp-server/analysis/k6-report.types';

describe('k6 results analysis', () => {
  test('collects failed checks from root and nested k6 groups', () => {
    const report: K6SummaryReport = {
      metrics: {},
      root_group: {
        name: '',
        path: '',
        id: 'root',
        checks: {
          'passing root check': {
            name: 'passing root check',
            path: '::passing root check',
            id: 'passing-root',
            passes: 10,
            fails: 0,
          },
          'failing root check': {
            name: 'failing root check',
            path: '::failing root check',
            id: 'failing-root',
            passes: 8,
            fails: 2,
          },
        },
        groups: {
          '/api/incidents endpoints': {
            name: '/api/incidents endpoints',
            path: '::/api/incidents endpoints',
            id: 'incidents',
            checks: {
              'failing nested check': {
                name: 'failing nested check',
                path: '::/api/incidents endpoints::failing nested check',
                id: 'failing-nested',
                passes: 9,
                fails: 1,
              },
            },
            groups: {},
          },
        },
      },
    };

    expect(getFailedChecks(report)).toEqual([
      {
        groupName: 'root',
        path: '::failing root check',
        name: 'failing root check',
        passes: 8,
        fails: 2,
      },
      {
        groupName: '/api/incidents endpoints',
        path: '::/api/incidents endpoints::failing nested check',
        name: 'failing nested check',
        passes: 9,
        fails: 1,
      },
    ]);
  });

  test('reports only thresholds marked failed in the k6 engine summary', () => {
    const report: K6SummaryReport = {
      metrics: {
        get_incidents_success: {
          thresholds: {
            'rate>0.99': false,
          },
        },
        http_req_failed: {
          thresholds: {
            'rate<0.01': true,
          },
        },
      },
      root_group: {
        name: '',
        path: '',
        id: 'root',
        checks: {},
        groups: {},
      },
    };

    expect(getFailedThresholds(report)).toEqual([
      {
        metricName: 'http_req_failed',
        thresholdDescription: 'rate<0.01',
      },
    ]);
  });
});
