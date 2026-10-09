// Filesystem locations owned by the dashboard itself (not by Claude Code).
// CAD_DATA_DIR / CAD_ACCOUNTS_FILE override the state locations, so tests and a copy of the app
// (PORT=4399) never touch the owner's real data.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.CAD_DATA_DIR || path.join(APP_ROOT, 'data'); // machine-specific state (gitignored)
export const ACCOUNTS_FILE = process.env.CAD_ACCOUNTS_FILE || path.join(APP_ROOT, 'accounts.json'); // account registry (gitignored)
export const PUBLIC_DIR = path.join(APP_ROOT, 'public'); // served without auth
export const DASHBOARD_DIR = path.join(APP_ROOT, 'dashboard'); // served only with a passkey session
export const HANDBOOK_DIR = path.join(APP_ROOT, 'handbook'); // personal Claude Code notes (Markdown, tracked in git)
export const WEBAUTHN_BROWSER_BUNDLE_DIR = path.join(APP_ROOT, 'node_modules', '@simplewebauthn', 'browser', 'dist', 'bundle');
