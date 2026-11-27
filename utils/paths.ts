/**
 * Shared file paths.
 *
 * Why a separate file? Spec files must NOT import from other test files
 * (Playwright would register those tests twice). Shared constants live here.
 */
import path from 'node:path';

/** Where the setup project saves the logged-in browser state (cookies + localStorage). */
export const AUTH_FILE = path.join(__dirname, '..', 'playwright', '.auth', 'standard-user.json');
