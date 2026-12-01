/**
 * Incident Tracker Workspace Access
 */

import { type Page, type Locator } from '@playwright/test';

export class WorkspaceAccess {
  readonly page: Page;

  // Health Banner
  readonly healthBanner: Locator;
  readonly refreshHealthButton: Locator;

  //Login Panel
  readonly authBar: Locator;
  readonly userNameInput: Locator;
  readonly roleDropdown: Locator;
  readonly loginButton: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.healthBanner = page.getByTestId('health-banner');
    this.refreshHealthButton = page.getByTestId('refresh-health-button');

    this.authBar = page.getByTestId('auth-bar');
    this.userNameInput = page.getByTestId('username-input');
    this.roleDropdown = page.getByTestId('role-select');
    this.loginButton = page.getByTestId('login-button');
    this.logoutButton = page.getByTestId('logout-button');
  }

  async goto() {
    await this.page.goto('/');
  }

  async login(username: string, role: string) {
    await this.userNameInput.fill(username);
    await this.roleDropdown.selectOption(role);
    await this.loginButton.click();
  }

  async logout() {
    await this.logoutButton.click();
  }
}
