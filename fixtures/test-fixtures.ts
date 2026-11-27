/**
 * CUSTOM FIXTURES
 * ---------------
 * Fixtures are Playwright's dependency-injection system. Built-in ones you
 * already know: `page`, `context`, `browser`, `request`.
 *
 * Here we ADD our own (`loginPage`, `dashboardPage`) so every test can just
 * ask for them:
 *
 *    test('x', async ({ loginPage }) => { await loginPage.goto(); });
 *
 * …instead of writing `const loginPage = new LoginPage(page)` in every test.
 *
 * IMPORTANT: UI specs import `test` and `expect` from THIS file,
 * not from '@playwright/test'.
 */
import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { DashboardPage } from '../pages/DashboardPage';

// 1) Describe the TYPES of our new fixtures.
type PageObjects = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
};

// 2) Extend the base test with fixture implementations.
export const test = base.extend<PageObjects>({
  // Each fixture receives other fixtures (here: `page`) and a `use` callback.
  // Code BEFORE `use()` = setup, code AFTER `use()` = teardown.
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
});

export { expect };
