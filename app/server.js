/**
 * =====================================================================
 *  QA Demo App – a tiny login system that our Playwright tests target
 * =====================================================================
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * Testing against public demo sites is fragile (they change or go down).
 * Owning the "system under test" means the project is 100% reproducible
 * on your laptop AND in GitHub Actions.
 *
 * It uses ONLY Node.js built-in modules (no Express), so there is
 * nothing extra to install. Playwright starts it automatically through
 * the `webServer` option in playwright.config.ts.
 *
 * ROUTES
 *   GET  /              -> redirects to /login or /dashboard
 *   GET  /health        -> "OK" (Playwright polls this to know the app is up)
 *   GET  /login         -> login page (HTML)
 *   GET  /dashboard     -> protected page (HTML) – needs a session cookie
 *   POST /api/login     -> JSON login endpoint, sets the session cookie
 *   POST /api/logout    -> destroys the session
 *   GET  /api/me        -> returns the logged-in user (or 401)
 */

const http = require('node:http');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;

// ---------------------------------------------------------------------
// "Database" of users. In a real app these would be hashed in a DB.
// ---------------------------------------------------------------------
const USERS = {
  standard_user: { password: 'Password123!', displayName: 'Standard User', role: 'user', locked: false },
  admin_user: { password: 'Admin123!', displayName: 'Admin User', role: 'admin', locked: false },
  locked_user: { password: 'Password123!', displayName: 'Locked User', role: 'user', locked: true },
};

// Active sessions: token -> username. Lives in memory (reset on restart).
const sessions = new Map();

// Centralised messages so the UI and API always say the same thing.
const MESSAGES = {
  required: 'Username and password are required',
  invalid: 'Invalid username or password',
  locked: 'This account has been locked. Please contact support.',
  badJson: 'Request body must be valid JSON',
  notAuthenticated: 'Not authenticated',
  pleaseLogin: 'Please log in to continue.',
};

// ---------------------------------------------------------------------
// Small helper functions
// ---------------------------------------------------------------------

/** Turns the "Cookie" header ("a=1; b=2") into an object { a: '1', b: '2' }. */
function parseCookies(req) {
  const header = req.headers.cookie || '';
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim().split('='))
      .filter(([key]) => key)
      .map(([key, ...value]) => [key, decodeURIComponent(value.join('='))]),
  );
}

/** Returns the user object for the current request's session, or null. */
function getSessionUser(req) {
  const token = parseCookies(req).session;
  const username = token && sessions.get(token);
  return username ? { username, ...USERS[username] } : null;
}

function sendJson(res, status, body, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...extraHeaders });
  res.end(JSON.stringify(body));
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

/** Prevents HTML injection when we print user data into a page. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Reads the full request body as a string (with a 1 MB safety limit). */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) {
        req.destroy();
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

// ---------------------------------------------------------------------
// HTML pages. Notice the testing-friendly markup:
//   * every input has a <label>      -> enables page.getByLabel()
//   * buttons have clear text        -> enables page.getByRole('button')
//   * key elements have data-testid  -> enables page.getByTestId()
//   * errors use role="alert"        -> accessible AND easy to assert
// ---------------------------------------------------------------------
const STYLES = `
  * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: linear-gradient(135deg,#1e3a8a,#0ea5e9); }
  .card { background: #fff; width: 100%; max-width: 380px; padding: 2rem; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,.2); }
  h1 { margin-top: 0; color: #1e3a8a; }
  label { display: block; margin: .75rem 0 .25rem; font-weight: 600; }
  label.inline { display: flex; gap: .5rem; align-items: center; font-weight: 400; }
  input[type=text], input[type=password], input:not([type]) { width: 100%; padding: .6rem; border: 1px solid #cbd5e1; border-radius: 6px; }
  button { width: 100%; margin-top: 1rem; padding: .7rem; border: 0; border-radius: 6px; background: #1e3a8a; color: #fff; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: .6; cursor: wait; }
  .error { margin-top: 1rem; padding: .6rem; border-radius: 6px; background: #fee2e2; color: #991b1b; }
  .info  { padding: .6rem; border-radius: 6px; background: #e0f2fe; color: #075985; }
  .hint  { margin-top: 1rem; font-size: .8rem; color: #64748b; }
`;

function loginPage(infoMessage = '') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Login | QA Demo App</title>
  <style>${STYLES}</style>
</head>
<body>
  <main class="card">
    <h1>Sign in</h1>
    <p class="info" role="status" data-testid="login-info" ${infoMessage ? '' : 'hidden'}>${escapeHtml(infoMessage)}</p>

    <form id="login-form" novalidate>
      <label for="username">Username</label>
      <input id="username" name="username" autocomplete="username" />

      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" />

      <label class="inline"><input type="checkbox" id="show-password" /> Show password</label>

      <div class="error" role="alert" data-testid="login-error" hidden></div>

      <button type="submit">Log in</button>
    </form>

    <p class="hint">Demo users: standard_user, admin_user, locked_user</p>
  </main>

  <script>
    // ---- Client-side behaviour of the login page ----
    const form = document.getElementById('login-form');
    const errorBox = document.querySelector('[data-testid="login-error"]');
    const submitButton = form.querySelector('button[type="submit"]');
    const GENERIC_ERROR = 'Something went wrong. Please try again.';

    function showError(message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }

    // Show / hide password toggle
    document.getElementById('show-password').addEventListener('change', (event) => {
      document.getElementById('password').type = event.target.checked ? 'text' : 'password';
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();               // stop the normal full-page form post
      errorBox.hidden = true;
      errorBox.textContent = '';

      const username = form.username.value.trim();
      const password = form.password.value;

      // Client-side validation (the server validates again – never trust the client!)
      if (!username) return showError('Username is required');
      if (!password) return showError('Password is required');

      submitButton.disabled = true;
      try {
        const response = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          window.location.assign('/dashboard');
          return;
        }
        showError(data.error || GENERIC_ERROR);
      } catch {
        showError(GENERIC_ERROR);           // network failure, server down, etc.
      } finally {
        submitButton.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}

function dashboardPage(user) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Dashboard | QA Demo App</title>
  <style>${STYLES}</style>
</head>
<body>
  <main class="card">
    <h1>Welcome, ${escapeHtml(user.displayName)}</h1>
    <p data-testid="user-role">Role: ${escapeHtml(user.role)}</p>
    <p>You are securely logged in.</p>
    <button id="logout">Log out</button>
  </main>
  <script>
    document.getElementById('logout').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' });
      window.location.assign('/login');
    });
  </script>
</body>
</html>`;
}

// ---------------------------------------------------------------------
// Request router
// ---------------------------------------------------------------------
async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const route = `${req.method} ${url.pathname}`;

  switch (route) {
    case 'GET /health':
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('OK');

    case 'GET /':
      return redirect(res, getSessionUser(req) ? '/dashboard' : '/login');

    case 'GET /login':
      // Already logged in? Skip the login page.
      if (getSessionUser(req)) return redirect(res, '/dashboard');
      return sendHtml(res, 200, loginPage(url.searchParams.get('reason') === 'auth' ? MESSAGES.pleaseLogin : ''));

    case 'GET /dashboard': {
      const user = getSessionUser(req);
      // Protected route: no session -> bounce to login with a reason.
      if (!user) return redirect(res, '/login?reason=auth');
      return sendHtml(res, 200, dashboardPage(user));
    }

    case 'POST /api/login': {
      let body;
      try {
        body = JSON.parse((await readBody(req)) || '{}');
      } catch {
        return sendJson(res, 400, { error: MESSAGES.badJson });
      }

      const { username, password } = body;
      if (!username || !password) return sendJson(res, 400, { error: MESSAGES.required });

      const user = USERS[username];
      // Same message for "unknown user" and "wrong password" – a security best practice
      // (don't reveal which usernames exist).
      if (!user || user.password !== password) return sendJson(res, 401, { error: MESSAGES.invalid });
      if (user.locked) return sendJson(res, 423, { error: MESSAGES.locked });

      const token = crypto.randomUUID();
      sessions.set(token, username);

      return sendJson(
        res,
        200,
        { message: 'Login successful', user: { username, displayName: user.displayName, role: user.role } },
        // HttpOnly = JavaScript in the page cannot read the cookie (protects against XSS theft)
        { 'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=3600` },
      );
    }

    case 'POST /api/logout': {
      const token = parseCookies(req).session;
      if (token) sessions.delete(token);
      return sendJson(res, 200, { message: 'Logged out' }, { 'Set-Cookie': 'session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' });
    }

    case 'GET /api/me': {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: MESSAGES.notAuthenticated });
      return sendJson(res, 200, { username: user.username, displayName: user.displayName, role: user.role });
    }

    default:
      return sendJson(res, 404, { error: 'Not found' });
  }
}

http
  .createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error(err);
      sendJson(res, 500, { error: 'Internal server error' });
    });
  })
  .listen(PORT, () => console.log(`QA Demo App running at http://localhost:${PORT}`));
