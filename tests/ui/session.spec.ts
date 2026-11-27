/**
 * SESSION & ROUTE-PROTECTION TESTS
 * Covers: protected routes, reusing a saved login (storageState), logout, cookies.
 */
import { test, expect } from '../../fixtures/test-fixtures';
import { USERS, MESSAGES } from '../../test-data/users';
import { AUTH_FILE } from '../../utils/paths';

test.describe('Protected routes (logged out)', () => {
  test('visiting /dashboard redirects to login with a message', async ({ page, loginPage, dashboardPage }) => {
    await dashboardPage.goto();

    await expect(page).toHaveURL(/\/login\?reason=auth$/);
    await expect(loginPage.infoMessage).toHaveText(MESSAGES.pleaseLogin);
  });
});

test.describe('Authenticated user (reused session)', () => {
  // Load the cookies saved by tests/setup/auth.setup.ts.
  // Every test in this block starts ALREADY logged in – no UI login needed.
  test.use({ storageState: AUTH_FILE });

  test('can open the dashboard directly', { tag: '@smoke' }, async ({ dashboardPage }) => {
    await dashboardPage.goto();
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName, USERS.standard.role);
  });

  test('session survives a page reload', async ({ page, dashboardPage }) => {
    await dashboardPage.goto();
    await page.reload();
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName);
  });

  test('visiting /login while logged in redirects to the dashboard', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('session cookie is HttpOnly (not readable by page JavaScript)', async ({ page, context, dashboardPage }) => {
    await dashboardPage.goto();

    // context.cookies() CAN see HttpOnly cookies (it's the browser's view)...
    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name === 'session');
    expect(session, 'session cookie should exist').toBeDefined();
    expect(session?.httpOnly).toBe(true);

    // ...but page JavaScript (document.cookie) must NOT.
    const visibleToJs = await page.evaluate(() => document.cookie);
    expect(visibleToJs).not.toContain('session=');
  });

  // ⚠️ We do NOT test logout here: logging out would destroy the SHARED
  // session that other parallel tests are using -> random failures (flaky tests).
});

test.describe('Logout', () => {
  test('user can log out and can no longer access the dashboard', async ({ page, context, loginPage, dashboardPage }) => {
    // Fresh, private login just for this test (see warning above).
    await loginPage.goto();
    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName);

    await test.step('log out', async () => {
      await dashboardPage.logout();
      await expect(page).toHaveURL(/\/login$/);
    });

    await test.step('session cookie is cleared', async () => {
      const cookies = await context.cookies();
      expect(cookies.find((c) => c.name === 'session')).toBeUndefined();
    });

    await test.step('dashboard is protected again', async () => {
      await dashboardPage.goto();
      await expect(page).toHaveURL(/\/login\?reason=auth$/);
    });
  });

  test('browser Back button after logout does not reveal the dashboard', async ({ page, loginPage, dashboardPage }) => {
    await loginPage.goto();
    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName);

    await dashboardPage.logout();
    await expect(page).toHaveURL(/\/login$/);

    await page.goBack();
    await page.reload(); // force a real server round-trip
    await expect(page).toHaveURL(/\/login\?reason=auth$/);
  });
});
