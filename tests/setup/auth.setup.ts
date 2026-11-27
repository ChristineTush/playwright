/**
 * AUTHENTICATION SETUP (runs before the UI projects – see `dependencies` in the config)
 * ----------------------------------------------------------------------------------
 * Logging in through the UI in every test is slow. Instead we:
 *   1. Log in ONCE via the API (fast, no browser needed)
 *   2. Save the cookies to a JSON file (the "storage state")
 *   3. Tests that need a logged-in user load that file -> they start already authenticated
 *
 * The login UI itself is still fully tested in tests/ui/login.spec.ts.
 */
import { test as setup, expect } from '@playwright/test';
import { USERS } from '../../test-data/users';
import { AUTH_FILE } from '../../utils/paths';

setup('authenticate standard user via API', async ({ request }) => {
  // `request` is an API client that shares baseURL and stores cookies it receives.
  const response = await setup.step('POST /api/login', async () =>
    request.post('/api/login', {
      data: { username: USERS.standard.username, password: USERS.standard.password }, // sent as JSON
    }),
  );

  expect(response.ok(), 'login API should succeed').toBeTruthy();

  // Persist cookies (incl. the HttpOnly session cookie) for the UI tests.
  await request.storageState({ path: AUTH_FILE });
});
