export function summarizePlaywrightJson(rawJson: string): string {
  try {
    const report = JSON.parse(rawJson);
    const stats = report.stats ?? {};
    const failures: Array<{ title: string; file: string; error: string }> = [];

    for (const suite of report.suites ?? []) {
      collectPlaywrightFailures(suite, failures);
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

export function collectPlaywrightFailures(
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
    collectPlaywrightFailures(child, failures);
  }
}
