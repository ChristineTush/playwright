/**
 * playwright.config.ts – the "control centre" of the test framework.
 * Docs: https://playwright.dev/docs/test-configuration
 */
import { defineConfig, devices } from '@playwright/test';

// `process.env.CI` is automatically set to "true" by GitHub Actions.
const isCI = !!process.env.CI;

const PORT = Number(process.env.PORT ?? 3000);
// Point tests at another environment with: BASE_URL=https://staging.example.com npx playwright test
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  // Run tests inside files in parallel, not just files in parallel.
  fullyParallel: true,

  // Fail the CI build if someone accidentally commits `test.only`.
  forbidOnly: isCI,

  // Retry flaky failures on CI only. Locally you want to see failures immediately.
  retries: isCI ? 2 : 0,

  // GitHub runners have 2–4 CPUs; keep workers modest there. Locally: Playwright decides.
  workers: isCI ? 2 : undefined,

  // Max time per test, and per expect() assertion.
  timeout: 30_000,
  expect: { timeout: 5_000 },

  // Reporters:
  //  - locally: a pretty HTML report + console list
  //  - on CI:   a "blob" report (merged later into one HTML report), GitHub annotations, console list
  reporter: isCI
    ? [
        ['blob', { fileName: `report-${process.env.BLOB_REPORT_NAME ?? 'ci'}.zip` }],
        ['github'],
        ['list'],
      ]
    : [['html', { open: 'never' }], ['list']],

  // Settings shared by ALL projects below.
  use: {
    baseURL: BASE_URL,            // lets us write page.goto('/login') instead of full URLs
    trace: 'on-first-retry',      // record a full trace when a test is retried (debug gold!)
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    testIdAttribute: 'data-testid',
  },

  // "Projects" = groups of tests with their own settings (browsers, folders, dependencies).
  projects: [
    // 1) Setup project: logs in ONCE and saves the session to a file (see tests/setup/auth.setup.ts).
    { name: 'setup', testDir: './tests/setup', testMatch: /.*\.setup\.ts/ },

    // 2) API tests: no browser needed – fast!
    { name: 'api', testDir: './tests/api' },

    // 3) UI tests on the three browser engines. They depend on `setup` so the saved session exists.
    { name: 'chromium', testDir: './tests/ui', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    { name: 'firefox', testDir: './tests/ui', use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'] },
    { name: 'webkit', testDir: './tests/ui', use: { ...devices['Desktop Safari'] }, dependencies: ['setup'] },
  ],

  // Playwright starts our demo app before the tests and stops it afterwards.
  // Skipped automatically when BASE_URL points somewhere else.
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run start:app',
        url: `${BASE_URL}/health`,          // Playwright waits until this returns 2xx
        reuseExistingServer: !isCI,         // locally, reuse the app if you already started it
        timeout: 30_000,
        env: { PORT: String(PORT) },
      },
});
