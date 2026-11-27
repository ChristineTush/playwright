/**
 * AUTH API TESTS – no browser involved.
 * The `request` fixture is an HTTP client (like Postman inside your tests).
 * It uses `baseURL` from the config and remembers cookies between calls
 * within the same test.
 *
 * Run:  npm run test:api
 */
import { test, expect } from '@playwright/test';
import { USERS, MESSAGES } from '../../test-data/users';

test.describe('POST /api/login', () => {
  test('returns 200, user details and a secure session cookie', { tag: '@smoke' }, async ({ request }) => {
    const response = await request.post('/api/login', {
      data: { username: USERS.standard.username, password: USERS.standard.password },
    });

    // Status code
    expect(response.status()).toBe(200);

    // Response body (toMatchObject = "contains at least these fields")
    const body = await response.json();
    expect(body).toMatchObject({
      message: 'Login successful',
      user: { username: USERS.standard.username, displayName: USERS.standard.displayName, role: 'user' },
    });
    // Security: the password must NEVER be echoed back.
    expect(JSON.stringify(body)).not.toContain(USERS.standard.password);

    // Headers
    const setCookie = response.headers()['set-cookie'];
    expect(setCookie).toContain('session=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
  });

  // Table-driven negative tests: [title, payload, expected status, expected error]
  const negativeCases = [
    ['wrong password', { username: USERS.standard.username, password: 'nope' }, 401, MESSAGES.invalidCredentials],
    ['unknown user', { username: 'nobody', password: 'x' }, 401, MESSAGES.invalidCredentials],
    ['missing password', { username: USERS.standard.username }, 400, MESSAGES.bothRequired],
    ['missing username', { password: USERS.standard.password }, 400, MESSAGES.bothRequired],
    ['empty body', {}, 400, MESSAGES.bothRequired],
    ['locked account', { username: USERS.locked.username, password: USERS.locked.password }, 423, MESSAGES.accountLocked],
  ] as const;

  for (const [title, payload, status, error] of negativeCases) {
    test(`returns ${status} for ${title}`, async ({ request }) => {
      const response = await request.post('/api/login', { data: payload });

      expect(response.status()).toBe(status);
      expect(await response.json()).toEqual({ error });
      // No session cookie should be issued on failure.
      expect(response.headers()['set-cookie']).toBeUndefined();
    });
  }

  test('returns 400 for malformed JSON', async ({ request }) => {
    const response = await request.post('/api/login', {
      headers: { 'Content-Type': 'application/json' },
      data: Buffer.from('{ this is not json'), // a string is sent as-is
    });
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: MESSAGES.invalidJson });
  });
});

test.describe('Session lifecycle: /api/me and /api/logout', () => {
  test('GET /api/me returns 401 without a session', async ({ request }) => {
    const response = await request.get('/api/me');
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: MESSAGES.notAuthenticated });
  });

  test('full flow: login -> me -> logout -> me', async ({ request }) => {
    await test.step('login', async () => {
      const res = await request.post('/api/login', {
        data: { username: USERS.admin.username, password: USERS.admin.password },
      });
      expect(res.ok()).toBeTruthy();
    });

    await test.step('me returns the logged-in user (cookie sent automatically)', async () => {
      const res = await request.get('/api/me');
      expect(res.status()).toBe(200);
      expect(await res.json()).toEqual({
        username: USERS.admin.username,
        displayName: USERS.admin.displayName,
        role: 'admin',
      });
    });

    await test.step('logout', async () => {
      const res = await request.post('/api/logout');
      expect(res.status()).toBe(200);
    });

    await test.step('me returns 401 after logout', async () => {
      const res = await request.get('/api/me');
      expect(res.status()).toBe(401);
    });
  });

  test('dashboard HTML is not served without a session', async ({ request }) => {
    // maxRedirects: 0 -> inspect the redirect itself instead of following it.
    const response = await request.get('/dashboard', { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers()['location']).toBe('/login?reason=auth');
  });

  test('health endpoint is up', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.ok()).toBeTruthy();
    expect(await response.text()).toBe('OK');
  });
});
