/**
 * PAGE OBJECT MODEL (POM)
 * -----------------------
 * A Page Object wraps ONE page of the app. It holds:
 *   1. Locators  – HOW to find elements (defined once, reused everywhere)
 *   2. Actions   – WHAT a user can do on the page (login, toggle password…)
 *
 * Benefit: if the UI changes (e.g. the button text), you fix ONE file,
 * not 30 tests. Tests read like plain English: `await loginPage.login(u, p)`.
 */
import { type Page, type Locator, expect } from '@playwright/test';

export class LoginPage {
  // `readonly` = assigned once in the constructor, never re-assigned.
  readonly page: Page;
  readonly heading: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly showPasswordCheckbox: Locator;
  readonly loginButton: Locator;
  readonly errorMessage: Locator;
  readonly infoMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    // LOCATOR STRATEGY (Playwright recommended order):
    //   getByRole  > getByLabel > getByText > getByTestId > CSS/XPath (last resort)
    // User-facing locators make tests resilient AND check accessibility for free.
    this.heading = page.getByRole('heading', { name: 'Sign in' });
    this.usernameInput = page.getByLabel('Username');
    // exact: true -> don't also match the "Show password" checkbox label
    this.passwordInput = page.getByLabel('Password', { exact: true });
    this.showPasswordCheckbox = page.getByLabel('Show password');
    this.loginButton = page.getByRole('button', { name: 'Log in' });
    this.errorMessage = page.getByTestId('login-error');
    this.infoMessage = page.getByTestId('login-info');
  }

  /** Opens the login page and confirms it rendered. */
  async goto(): Promise<void> {
    await this.page.goto('/login'); // relative to `baseURL` in playwright.config.ts
    await expect(this.heading).toBeVisible();
  }

  /** Fills the form and clicks "Log in". */
  async login(username: string, password: string): Promise<void> {
    // fill() clears the field first, then types. Playwright AUTO-WAITS for the
    // element to be visible + enabled – no manual sleeps needed!
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /** Same as login() but submits with the Enter key (keyboard users). */
  async loginWithEnterKey(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.passwordInput.press('Enter');
  }

  /** Asserts the error box shows the expected text. */
  async expectErrorMessage(message: string | RegExp): Promise<void> {
    // Web-first assertions RETRY until they pass or time out (expect.timeout).
    await expect(this.errorMessage).toBeVisible();
    await expect(this.errorMessage).toHaveText(message);
  }
}
