// Filesystem locations owned by the dashboard itself (not by Claude Code).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(APP_ROOT, 'data'); // machine-specific state (gitignored)
export const ACCOUNTS_FILE = path.join(APP_ROOT, 'accounts.json'); // account registry (gitignored)
export const PUBLIC_DIR = path.join(APP_ROOT, 'public'); // served without auth
export const DASHBOARD_DIR = path.join(APP_ROOT, 'dashboard'); // served only with a passkey session
export const HANDBOOK_DIR = path.join(APP_ROOT, 'handbook'); // personal Claude Code notes (Markdown, tracked in git)
export const WEBAUTHN_BROWSER_BUNDLE_DIR = path.join(APP_ROOT, 'node_modules', '@simplewebauthn', 'browser', 'dist', 'bundle');
