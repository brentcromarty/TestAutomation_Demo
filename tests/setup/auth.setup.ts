import { test as setup, expect } from '@playwright/test';
import { WorkspaceAccess } from '../page_objects/WorkspaceAccess';
import path from 'path';

const authFile = path.join(process.cwd(), 'playwright/.auth/user.json');

const USERNAME = 'brent.cromarty';
const VIEWER_ROLE = 'Viewer';
const RESPONDER_ROLE = 'Responder';

setup('authenticate', async ({ page }) => {
  const trackerPage = new WorkspaceAccess(page);
  await trackerPage.goto();
  await trackerPage.login(USERNAME, VIEWER_ROLE);

  // Wait until the page receives the cookies/tokens and redirects
  await expect(trackerPage.page.getByText(USERNAME)).toBeVisible();

  // Save the signed-in state to the file
  await trackerPage.page.context().storageState({ path: authFile });
});
