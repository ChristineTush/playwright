/**
 * Page Object for the protected /dashboard page.
 */
import { type Page, type Locator, expect } from '@playwright/test';

export class DashboardPage {
  readonly page: Page;
  readonly welcomeHeading: Locator;
  readonly userRole: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // A regex matches "Welcome, <anyone>" – the exact name is checked in expectLoggedInAs().
    this.welcomeHeading = page.getByRole('heading', { name: /^Welcome,/ });
    this.userRole = page.getByTestId('user-role');
    this.logoutButton = page.getByRole('button', { name: 'Log out' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard');
  }

  /** Verifies we're on the dashboard as the given user. */
  async expectLoggedInAs(displayName: string, role?: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/dashboard$/);
    await expect(this.welcomeHeading).toHaveText(`Welcome, ${displayName}`);
    if (role) {
      await expect(this.userRole).toHaveText(`Role: ${role}`);
    }
  }

  async logout(): Promise<void> {
    await this.logoutButton.click();
  }
}
