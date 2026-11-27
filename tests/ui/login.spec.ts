/**
 * LOGIN PAGE – UI TESTS
 * Covers: rendering, happy paths, data-driven negatives, validation,
 * keyboard support, password visibility, and network mocking.
 *
 * Run only this file:   npx playwright test tests/ui/login.spec.ts --project=chromium
 */
import { test, expect } from '../../fixtures/test-fixtures';
import { USERS, VALID_USERS, INVALID_LOGIN_CASES, MESSAGES } from '../../test-data/users';

test.describe('Login page', () => {
  // Runs before EACH test in this describe block. Every test gets a FRESH
  // browser context (clean cookies) – tests are isolated from each other.
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('renders all form elements', async ({ page, loginPage }) => {
    await expect(page).toHaveTitle('Login | QA Demo App');
    await expect(loginPage.usernameInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.loginButton).toBeEnabled();

    // Password must be masked by default.
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');

    // No error should be shown before the user does anything.
    await expect(loginPage.errorMessage).toBeHidden();
  });

  // Tags (@smoke) let you run subsets:  npx playwright test --grep @smoke
  test('standard user can log in and reach the dashboard', { tag: '@smoke' }, async ({ loginPage, dashboardPage }) => {
    // test.step() groups actions – steps show up nicely in the HTML report & trace.
    await test.step('submit valid credentials', async () => {
      await loginPage.login(USERS.standard.username, USERS.standard.password);
    });

    await test.step('verify dashboard is shown', async () => {
      await dashboardPage.expectLoggedInAs(USERS.standard.displayName, USERS.standard.role);
    });
  });

  // ---------------- DATA-DRIVEN TESTS ----------------
  // A normal `for` loop generates one independent test per data row.
  for (const user of VALID_USERS) {
    test(`valid login works for ${user.username}`, async ({ loginPage, dashboardPage }) => {
      await loginPage.login(user.username, user.password);
      await dashboardPage.expectLoggedInAs(user.displayName, user.role);
    });
  }

  for (const { title, username, password } of INVALID_LOGIN_CASES) {
    test(`rejects login: ${title}`, async ({ page, loginPage }) => {
      await loginPage.login(username, password);

      await loginPage.expectErrorMessage(MESSAGES.invalidCredentials);
      // We must stay on the login page.
      await expect(page).toHaveURL(/\/login$/);
    });
  }

  test('locked user sees a locked-account message', async ({ page, loginPage }) => {
    await loginPage.login(USERS.locked.username, USERS.locked.password);

    await loginPage.expectErrorMessage(MESSAGES.accountLocked);
    await expect(page).toHaveURL(/\/login$/);
  });

  // ---------------- FIELD VALIDATION ----------------
  test.describe('client-side validation', () => {
    test('shows error when username is empty', async ({ loginPage }) => {
      await loginPage.login('', USERS.standard.password);
      await loginPage.expectErrorMessage(MESSAGES.usernameRequired);
    });

    test('shows error when password is empty', async ({ loginPage }) => {
      await loginPage.login(USERS.standard.username, '');
      await loginPage.expectErrorMessage(MESSAGES.passwordRequired);
    });

    test('whitespace-only username is treated as empty', async ({ loginPage }) => {
      await loginPage.login('    ', USERS.standard.password);
      await loginPage.expectErrorMessage(MESSAGES.usernameRequired);
    });

    test('does not call the API when the form is invalid', async ({ page, loginPage }) => {
      // Listen to every request the page makes and record login API calls.
      const apiCalls: string[] = [];
      page.on('request', (req) => {
        if (req.url().includes('/api/login')) apiCalls.push(req.url());
      });

      await loginPage.login('', '');
      await loginPage.expectErrorMessage(MESSAGES.usernameRequired);
      expect(apiCalls).toHaveLength(0);
    });
  });

  // ---------------- UX / ACCESSIBILITY ----------------
  test('can submit the form with the Enter key', async ({ loginPage, dashboardPage }) => {
    await loginPage.loginWithEnterKey(USERS.standard.username, USERS.standard.password);
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName);
  });

  test('"Show password" toggles password visibility', async ({ loginPage }) => {
    await loginPage.passwordInput.fill('secret');

    await loginPage.showPasswordCheckbox.check();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'text');

    await loginPage.showPasswordCheckbox.uncheck();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');
  });

  test('user can log in after a failed attempt', async ({ loginPage, dashboardPage }) => {
    await loginPage.login(USERS.standard.username, 'wrong');
    await loginPage.expectErrorMessage(MESSAGES.invalidCredentials);

    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await dashboardPage.expectLoggedInAs(USERS.standard.displayName);
  });

  // ---------------- NETWORK: WAITING & MOCKING ----------------
  test('sends the correct request to the login API', async ({ page, loginPage }) => {
    // Start waiting BEFORE the action that triggers the request (avoids a race condition).
    const responsePromise = page.waitForResponse('**/api/login');

    await loginPage.login(USERS.standard.username, USERS.standard.password);

    const response = await responsePromise;
    expect(response.status()).toBe(200);
    expect(response.request().method()).toBe('POST');
    expect(response.request().postDataJSON()).toEqual({
      username: USERS.standard.username,
      password: USERS.standard.password,
    });
  });

  test('shows a friendly error when the server fails (mocked 500)', async ({ page, loginPage }) => {
    // page.route() intercepts the request and returns a FAKE response.
    // Great for testing error states that are hard to reproduce for real.
    await page.route('**/api/login', (route) =>
      route.fulfill({ status: 500, contentType: 'text/plain', body: 'Internal Server Error' }),
    );

    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await loginPage.expectErrorMessage(MESSAGES.genericError);
  });

  test('shows a friendly error when the network is down (aborted request)', async ({ page, loginPage }) => {
    await page.route('**/api/login', (route) => route.abort('internetdisconnected'));

    await loginPage.login(USERS.standard.username, USERS.standard.password);
    await loginPage.expectErrorMessage(MESSAGES.genericError);
  });

  test('disables the button while the request is in flight', async ({ page, loginPage }) => {
    // Delay the real response by 1s so we can observe the "loading" state.
    await page.route('**/api/login', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      await route.continue();
    });

    await loginPage.login(USERS.standard.username, 'wrong');
    await expect(loginPage.loginButton).toBeDisabled();
    // ...and re-enabled once the response arrives.
    await loginPage.expectErrorMessage(MESSAGES.invalidCredentials);
    await expect(loginPage.loginButton).toBeEnabled();
  });
});
