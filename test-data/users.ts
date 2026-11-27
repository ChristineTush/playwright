/**
 * TEST DATA – kept separate from test logic.
 *
 * Tip: for a REAL environment never hard-code passwords. Read them from
 * environment variables, and on GitHub store them as repository Secrets:
 *   Settings -> Secrets and variables -> Actions -> New repository secret
 * then pass them to the workflow with `env: TEST_PASSWORD: ${{ secrets.TEST_PASSWORD }}`.
 * The fallbacks below only exist because this demo app is local.
 */

export interface TestUser {
  username: string;
  password: string;
  displayName: string;
  role: 'user' | 'admin';
}

export const USERS = {
  standard: {
    username: process.env.TEST_USERNAME ?? 'standard_user',
    password: process.env.TEST_PASSWORD ?? 'Password123!',
    displayName: 'Standard User',
    role: 'user',
  },
  admin: {
    username: 'admin_user',
    password: 'Admin123!',
    displayName: 'Admin User',
    role: 'admin',
  },
  locked: {
    username: 'locked_user',
    password: 'Password123!',
    displayName: 'Locked User',
    role: 'user',
  },
} satisfies Record<string, TestUser>; // `satisfies` = type-check without losing the exact keys

/** Users that should be able to log in successfully (used for data-driven tests). */
export const VALID_USERS: TestUser[] = [USERS.standard, USERS.admin];

/** Expected messages – one place to update if copy changes. */
export const MESSAGES = {
  usernameRequired: 'Username is required',
  passwordRequired: 'Password is required',
  bothRequired: 'Username and password are required',
  invalidCredentials: 'Invalid username or password',
  accountLocked: 'This account has been locked. Please contact support.',
  genericError: 'Something went wrong. Please try again.',
  pleaseLogin: 'Please log in to continue.',
  invalidJson: 'Request body must be valid JSON',
  notAuthenticated: 'Not authenticated',
} as const;

/** Negative scenarios for data-driven testing: one test is generated per row. */
export const INVALID_LOGIN_CASES = [
  { title: 'wrong password', username: USERS.standard.username, password: 'WrongPass!' },
  { title: 'unknown username', username: 'ghost_user', password: 'Password123!' },
  { title: 'username is case-sensitive', username: 'Standard_User', password: USERS.standard.password },
  { title: 'password is case-sensitive', username: USERS.standard.username, password: 'password123!' },
  { title: 'SQL-injection-like input', username: "' OR '1'='1", password: "' OR '1'='1" },
];
