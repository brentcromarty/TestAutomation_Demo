/**
 * Incident Tracker Incidents Filter Panel
 */

import { type Page, type Locator } from '@playwright/test';

export enum IncidentStatus {
  All = 'All statuses',
  Open = 'Open',
  Investigating = 'Investigating',
  Resolved = 'Resolved',
}

export enum IncidentStatusLabels {
  All = 'All incidents',
  Open = 'Open',
  Investigating = 'Investigating',
  Resolved = 'Resolved',
  NoResults = 'Filtered results',
}

export enum IncidentSeverity {
  All = 'All severities',
  P1 = 'P1 · Critical',
  P2 = 'P2 · High',
  P3 = 'P3 · Moderate',
  P4 = 'P4 · Low',
}

export class FilterPanel {
  readonly page: Page;
  readonly statusDropdown: Locator;
  readonly severityDropdown: Locator;
  readonly clearFiltersButton: Locator;
  readonly resultLabel: Locator;

  constructor(page: Page) {
    this.page = page;

    this.statusDropdown = page.getByTestId('status-filter');
    this.severityDropdown = page.getByTestId('severity-filter');
    this.clearFiltersButton = page.getByTestId('clear-filters-button');
    this.resultLabel = page.locator('span#result-label');
  }

  async goto() {
    await this.page.goto('/');
  }

  async selectStatus(status: IncidentStatus) {
    await this.statusDropdown.selectOption(status);
  }

  async selectSeverity(severity: IncidentSeverity) {
    await this.severityDropdown.selectOption(severity);
  }

  async clearFilters() {
    await this.clearFiltersButton.click();
  }
}
