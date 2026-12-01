/**
 * Incident Tracker Incidents Table
 */

import { type Page, type Locator } from '@playwright/test';

export class IncidentsTable {
  readonly page: Page;
  readonly incidentsTable: Locator;
  readonly emptyStateTable: Locator;
  readonly severityBadges: Locator;
  readonly statusBadges: Locator;

  constructor(page: Page) {
    this.page = page;
    this.incidentsTable = page.getByTestId('incidents-table');
    this.emptyStateTable = page.locator('div#empty-state');
    this.severityBadges = page.getByTestId('severity-badge');
    this.statusBadges = page.getByTestId('status-badge');
  }
}
