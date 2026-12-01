import { test, expect } from '@playwright/test';
import {
  IncidentStatus,
  IncidentStatusLabels,
  IncidentSeverity,
  FilterPanel,
} from '../page_objects/FilterPanel';
import { IncidentsTable } from '../page_objects/IncidentsTable';

const statuses = IncidentStatus;
const statusLabels = IncidentStatusLabels;
const severities = IncidentSeverity;

test.describe('Validate Incident Status and Severity Filtering', () => {
  let filterPanel: FilterPanel;

  test.beforeEach(async ({ page }) => {
    filterPanel = new FilterPanel(page);
    await page.goto('/');
  });

  for (const status of Object.values(statuses)) {
    test(`View ${status} Incidents`, async ({ page }) => {
      const incidentsTable = new IncidentsTable(page);
      await filterPanel.selectStatus(status);
      await filterPanel.selectSeverity(severities.All);

      if (status === statuses.All) {
        await expect(filterPanel.resultLabel).toHaveText(statusLabels.All);
        return;
      }

      // Wait for the incidents table OR empty state to display before validating
      const visibleTable = incidentsTable.incidentsTable
        .or(incidentsTable.emptyStateTable)
        .filter({ visible: true });
      await expect(visibleTable).toBeVisible();

      if (await incidentsTable.emptyStateTable.isVisible()) {
        await expect(filterPanel.resultLabel).toHaveText(statusLabels.NoResults);
        await expect(incidentsTable.incidentsTable).toBeHidden();
      } else {
        await expect(filterPanel.resultLabel).toHaveText(status);
        //Make sure atleast one status badge is visible before testing
        //as our criteria here is "0 badges with the incorrect badge value"
        await expect(incidentsTable.statusBadges.first()).toBeVisible();
        await expect(incidentsTable.statusBadges.filter({ hasNotText: status })).toHaveCount(0);
      }
    });
  }

  for (const severity of Object.values(severities)) {
    test(`View ${severity} Incidents`, async ({ page }) => {
      const incidentsTable = new IncidentsTable(page);
      await filterPanel.selectSeverity(severity);
      await filterPanel.selectStatus(statuses.All);

      if (severity === severities.All) {
        await expect(filterPanel.resultLabel).toHaveText(statusLabels.All);
        return;
      }

      // Wait for the incidents table OR empty state to display before validating
      const visibleTable = incidentsTable.incidentsTable
        .or(incidentsTable.emptyStateTable)
        .filter({ visible: true });
      await expect(visibleTable).toBeVisible();

      if (await incidentsTable.emptyStateTable.isVisible()) {
        await expect(filterPanel.resultLabel).toHaveText(statusLabels.NoResults);
        await expect(incidentsTable.incidentsTable).toBeHidden();
      } else {
        const splitSeverity = severity.split('·');
        const severityCode = splitSeverity[0].trim();
        await expect(filterPanel.resultLabel).toHaveText(severityCode);
        //Make sure atleast one status badge is visible before testing
        //as our criteria here is "0 badges with the incorrect badge value"
        await expect(incidentsTable.severityBadges.first()).toBeVisible();
        await expect(
          incidentsTable.severityBadges.filter({ hasNotText: severityCode }),
        ).toHaveCount(0);
      }
    });
  }

  test(`View Status and Severity combination for no incidents `, async ({ page }) => {
    const incidentsTable = new IncidentsTable(page);
    await filterPanel.selectStatus(statuses.Open);
    await filterPanel.selectSeverity(severities.P1);

    await expect(filterPanel.resultLabel).toHaveText(statusLabels.NoResults);
    await expect(incidentsTable.emptyStateTable).toBeVisible();
    await expect(incidentsTable.incidentsTable).toBeHidden();
  });

  test(`Verify Status and Severity combinations match`, async ({ page }) => {
    const incidentsTable = new IncidentsTable(page);
    await filterPanel.selectStatus(statuses.Investigating);
    await filterPanel.selectSeverity(severities.P1);
    const severityCode = severities.P1.split('·')[0].trim();
    const expectedResultLabel = `${statuses.Investigating} · ${severityCode}`;
    await expect(filterPanel.resultLabel).toHaveText(expectedResultLabel);

    await expect(incidentsTable.severityBadges.first()).toBeVisible();
    await expect(incidentsTable.severityBadges.filter({ hasNotText: severityCode })).toHaveCount(0);
    await expect(incidentsTable.statusBadges.first()).toBeVisible();
    await expect(
      incidentsTable.statusBadges.filter({ hasNotText: statuses.Investigating }),
    ).toHaveCount(0);
  });

  test(`Clear filters button resets filter and dropdowns`, async ({ page }) => {
    const filterPanel = new FilterPanel(page);
    await filterPanel.selectStatus(statuses.Resolved);
    await filterPanel.selectSeverity(severities.P4);
    await filterPanel.clearFilters();
    await expect(filterPanel.resultLabel).toHaveText(statusLabels.All);
    await expect(filterPanel.statusDropdown.locator('option:checked')).toHaveText(
      IncidentStatus.All,
    );
    await expect(filterPanel.severityDropdown.locator('option:checked')).toHaveText(
      IncidentSeverity.All,
    );
  });
});
