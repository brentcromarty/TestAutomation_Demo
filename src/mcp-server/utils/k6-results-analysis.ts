import fs from 'node:fs';
import path from 'node:path';
import type {
  K6ReportGroup,
  K6SummaryReport,
  K6FailedThreshold,
  K6CheckWithFails,
} from './k6-report.types.ts';

const K6_JSON_PATH = path.resolve(process.cwd(), 'k6_results');

export function parseK6JsonReports(): Array<string> {
  const jsonReports: Array<string> = [];
  if (fs.existsSync(K6_JSON_PATH)) {
    const jsonFiles: string[] = fs
      .readdirSync(K6_JSON_PATH)
      .filter((file) => path.extname(file).toLowerCase() === '.json');
    for (const file of jsonFiles) {
      const rawJson = fs.readFileSync(file, 'utf-8');
      const parsedJson = JSON.parse(rawJson);
      jsonReports.push(parsedJson);
    }
  }
  return jsonReports;
}

export function getFailedThresholds(report: K6SummaryReport): K6FailedThreshold[] {
  const failures: K6FailedThreshold[] = [];

  for (const [metricName, metric] of Object.entries(report.metrics)) {
    // Skip metrics that don't have thresholds defined
    if (!metric.thresholds) continue;

    for (const [thresholdDescription, failed] of Object.entries(metric.thresholds)) {
      if (failed) {
        failures.push({
          metricName,
          thresholdDescription,
        });
      }
    }
  }

  return failures;
}

export function getFailedChecks(report: K6SummaryReport): K6CheckWithFails[] {
  const results: K6CheckWithFails[] = [];

  function walkGroup(group: K6ReportGroup) {
    const groupName = group.name || 'root';

    for (const check of Object.values(group.checks)) {
      if (check.fails === 0) continue;

      results.push({
        groupName,
        path: check.path,
        name: check.name,
        passes: check.passes,
        fails: check.fails,
      });
    }

    for (const childGroup of Object.values(group.groups)) {
      walkGroup(childGroup);
    }
  }

  walkGroup(report.root_group);
  return results;
}

export function summarizeK6Results(k6SummaryReportFile: string): object {
  const rawJson = fs.readFileSync(k6SummaryReportFile, 'utf-8');
  const report: K6SummaryReport = JSON.parse(rawJson);
  return {
    failedThresholds: getFailedThresholds(report),
    failedChecks: getFailedChecks(report),
  };
}
