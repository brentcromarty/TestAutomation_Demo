// Minimal types for fields consumed from k6's --summary-export JSON.
export interface K6Metric {
  thresholds?: Record<string, boolean>;
}

export interface K6Check {
  name: string;
  path: string;
  id: string;
  passes: number;
  fails: number;
}

export interface K6ReportGroup {
  name: string;
  path: string;
  id: string;
  groups: Record<string, K6ReportGroup>;
  checks: Record<string, K6Check>;
}

export interface K6SummaryReport {
  metrics: Record<string, K6Metric>;
  root_group: K6ReportGroup;
}

export interface K6FailedThreshold {
  metricName: string;
  thresholdDescription: string;
}

export interface K6CheckWithFails {
  groupName: string;
  name: string;
  path: string;
  passes: number;
  fails: number;
}
