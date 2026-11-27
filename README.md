# 🎭 Playwright Login E2E – UI + API Test Automation with CI/CD

![Playwright Tests](https://github.com/<your-username>/playwright-login-e2e/actions/workflows/playwright.yml/badge.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-Test-2EAD33?logo=playwright&logoColor=white)

An end-to-end test automation framework for a login system, built with **Playwright + TypeScript** and run on every push by **GitHub Actions** across **Chromium, Firefox and WebKit**. Test reports are published automatically to **GitHub Pages**.

> 📊 **Live test report:** `https://<your-username>.github.io/playwright-login-e2e/`

---

## ✨ What this project demonstrates

| Area | Techniques |
|---|---|
| **Framework design** | Page Object Model, custom fixtures, separated test data, typed config |
| **UI testing** | User-facing locators (`getByRole`, `getByLabel`, `getByTestId`), web-first assertions, `test.step`, tags |
| **Data-driven testing** | One test generated per data row (valid users, invalid credentials, API error table) |
| **Auth strategy** | Log in once via API → save `storageState` → reuse session in UI tests |
| **Network control** | `waitForResponse`, request inspection, mocking 500 errors, aborting requests, delaying responses |
| **API testing** | Status codes, JSON bodies, headers, cookie security, full session lifecycle |
| **Security checks** | HttpOnly cookie, no password echo, protected routes, logout invalidation |
| **CI/CD** | Type-check gate, browser matrix, retries, traces on failure, merged HTML report, GitHub Pages deploy, nightly schedule |

## 🗂️ Project structure

```
playwright-login-e2e/
├── app/
│   └── server.js               # The system under test: a tiny dependency-free login app
├── pages/                      # Page Objects (locators + actions per page)
│   ├── LoginPage.ts
│   └── DashboardPage.ts
├── fixtures/
│   └── test-fixtures.ts        # Injects page objects into tests
├── test-data/
│   └── users.ts                # Users, messages, data-driven cases
├── utils/
│   └── paths.ts                # Shared constants (auth state file)
├── tests/
│   ├── setup/auth.setup.ts     # Logs in once, saves the session
│   ├── ui/login.spec.ts        # Login page UI tests
│   ├── ui/session.spec.ts      # Protected routes, session reuse, logout
│   └── api/auth.api.spec.ts    # REST API tests (no browser)
├── .github/workflows/playwright.yml   # CI/CD pipeline
├── playwright.config.ts        # Framework configuration
├── tsconfig.json
└── package.json
```

## 🚀 Getting started

**Prerequisites:** [Node.js 20+](https://nodejs.org) and Git.

```bash
# 1. Install dependencies (this also creates package-lock.json – COMMIT it, CI needs it)
npm install

# 2. Download the browsers Playwright drives
npx playwright install

# 3. Run everything (Playwright starts the demo app for you)
npm test

# 4. Open the HTML report
npm run report
```

Want to look at the app yourself? Run `npm run start:app` and open http://localhost:3000.

| Username | Password | Behaviour |
|---|---|---|
| `standard_user` | `Password123!` | Logs in as a normal user |
| `admin_user` | `Admin123!` | Logs in with admin role |
| `locked_user` | `Password123!` | Rejected – account locked |

## 🧪 Useful commands

| Command | What it does |
|---|---|
| `npm test` | All projects (api + 3 browsers) |
| `npm run test:api` | API tests only (fastest) |
| `npm run test:chromium` | UI tests in Chromium only |
| `npm run test:headed` | Watch the browser while tests run |
| `npm run test:ui` | **UI Mode** – time-travel debugging, watch mode (best for learning!) |
| `npm run test:debug` | Step through tests with the Playwright Inspector |
| `npx playwright test --grep @smoke` | Only tests tagged `@smoke` |
| `npx playwright test -g "locked"` | Only tests whose title contains "locked" |
| `npm run codegen` | Record clicks and generate test code |
| `npx playwright show-trace test-results/**/trace.zip` | Open a trace from a failed run |
| `npm run typecheck` | TypeScript compile check |

## ⚙️ CI/CD pipeline

```
typecheck ──► test [api | chromium | firefox | webkit]  (parallel)
                 └──► report (merge into one HTML report)
                         └──► deploy-report (GitHub Pages, main branch only)
```

- Triggers: push / PR to `main`, manual button, and a weekday nightly run.
- On CI: `retries: 2`, traces recorded on first retry, screenshots + videos kept on failure.
- Artifacts on every run: the merged **HTML report** and, for failures, the raw **traces/videos**.

### Publishing to GitHub

```bash
git init
git add .
git commit -m "feat: Playwright login E2E framework with CI/CD"
git branch -M main
git remote add origin https://github.com/<your-username>/playwright-login-e2e.git
git push -u origin main
```

Then: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The next run on `main` publishes the report. Replace `<your-username>` in this README so the badge works.

## 📚 Suggested learning path

Read the files in this order – every file is heavily commented:

1. `app/server.js` – understand what you're testing (routes, rules, messages).
2. `playwright.config.ts` – projects, baseURL, reporters, webServer, retries.
3. `pages/LoginPage.ts` → `pages/DashboardPage.ts` – locators & POM.
4. `fixtures/test-fixtures.ts` – how `loginPage` appears in test arguments.
5. `tests/ui/login.spec.ts` – assertions, steps, data-driven tests, network mocking.
6. `tests/setup/auth.setup.ts` + `tests/ui/session.spec.ts` – storageState auth reuse.
7. `tests/api/auth.api.spec.ts` – API testing with `request`.
8. `.github/workflows/playwright.yml` – the pipeline.

## 🏋️ Practice exercises (to sharpen your skills)

1. **Break a test on purpose** – change an expected message, run it, then debug with `npm run test:ui` and the trace viewer.
2. **Add a feature + tests** – make the server lock an account after 3 failed attempts; write UI and API tests for it (hint: use a dedicated user so parallel tests don't interfere).
3. **Visual testing** – add `await expect(page).toHaveScreenshot()` for the login page.
4. **Accessibility** – install `@axe-core/playwright` and assert there are no violations on `/login`.
5. **Mobile** – add a project using `devices['iPhone 14']` and make sure all tests pass.
6. **Sharding** – split the chromium job with `--shard=1/2` and `--shard=2/2` in the matrix.
7. **Second user session** – save an admin `storageState` in the setup and test admin-only content.

## 📄 License

MIT
