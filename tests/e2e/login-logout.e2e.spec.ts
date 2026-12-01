import { test, expect } from '@playwright/test';
import { WorkspaceAccess } from '../page_objects/WorkspaceAccess';

const USERNAME = 'brent.cromarty';
const VIEWER_ROLE = 'Viewer';
const RESPONDER_ROLE = 'Responder';

// Start this file without the viewer user setup to test login/logout
test.use({ storageState: { cookies: [], origins: [] } });

for (const role of [VIEWER_ROLE, RESPONDER_ROLE]) {
  test(`Login as ${role}`, async ({ page }) => {
    const trackerPage = new WorkspaceAccess(page);
    await trackerPage.goto();
    await trackerPage.login(USERNAME, role);
    await expect(trackerPage.page.getByText(USERNAME)).toBeVisible();
    await expect(trackerPage.authBar.getByText(role.toLowerCase(), { exact: true })).toBeVisible();
    await expect(trackerPage.logoutButton).toBeVisible();
    await trackerPage.logout();
    await expect(trackerPage.loginButton).toBeVisible();
  });
}
