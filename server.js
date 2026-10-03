// Local-only dashboard server for multiple Claude Code accounts.
// Public: home page (/), theme, /api/auth/*. Protected by passkey session: /manage/*, /api/accounts/*, /api/projects/*, /api/handbook/*.
import http from 'node:http';
import path from 'node:path';
import { PUBLIC_DIR, DASHBOARD_DIR, HANDBOOK_DIR, DATA_DIR, WEBAUTHN_BROWSER_BUNDLE_DIR } from './lib/app-paths.js';
import { sendJson, redirect, serveFile } from './lib/http/http-helpers.js';
import { createRequestGuard } from './lib/http/request-guard.js';
import { isAuthenticated, enableSessionPersistence } from './lib/auth/auth-session-store.js';
import { injectLiveReload, handleDevEvents, watchFrontend } from './lib/dev/dev-live-reload.js';
import { initPasskeyAuth } from './lib/auth/passkey-auth-service.js';
import { handleAuthApi } from './lib/auth/auth-routes.js';
import { handleAccountApi } from './lib/accounts/account-routes.js';
import { handleProjectApi } from './lib/memory/project-memory-routes.js';
import { handleHandbookApi } from './lib/handbook/handbook-routes.js';
import { discardAllDrafts } from './lib/accounts/account-config-dir-cleanup.js';
import { getAccounts } from './lib/accounts/account-registry.js';
import { ensureOnboardingComplete } from './lib/accounts/claude-onboarding-state.js';

const PORT = Number(process.env.PORT) || 4317;
const CANONICAL_HOST = `localhost:${PORT}`; // WebAuthn needs the "localhost" origin
const isTrustedRequest = createRequestGuard(PORT);
// `npm run dev`: node --watch restarts on server code changes; pages live-reload on frontend changes
const DEV = process.argv.includes('--dev');
const pageOptions = DEV ? { transformHtml: injectLiveReload } : {};

async function route(req, res) {
  const urlPath = req.url.split('?')[0];
  const parts = urlPath.split('/').filter(Boolean);

  // APIs
  if (parts[0] === 'api' && parts[1] === 'auth') return handleAuthApi(req, res, parts.slice(2).join('/'));
  if (parts[0] === 'api' && parts[1] === 'accounts') {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    return handleAccountApi(req, res, parts.slice(2));
  }
  if (parts[0] === 'api' && parts[1] === 'projects') {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    return handleProjectApi(req, res, parts.slice(2));
  }
  if (parts[0] === 'api' && parts[1] === 'handbook') {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: 'Unauthorized' });
    return handleHandbookApi(req, res, parts.slice(2));
  }
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
  if (DEV && urlPath === '/__dev/events') return handleDevEvents(req, res);

  // Normalize page visits from 127.0.0.1 so WebAuthn works
  if (req.headers.host !== CANONICAL_HOST) return redirect(res, `http://${CANONICAL_HOST}${req.url}`);

  // Protected dashboard
  if (parts[0] === 'manage') {
    if (!isAuthenticated(req)) return redirect(res, '/');
    if (urlPath === '/manage') return redirect(res, '/manage/'); // relative asset paths need the slash
    return serveFile(res, DASHBOARD_DIR, parts.slice(1).join('/'), pageOptions);
  }

  // Public pages/assets
  if (urlPath === '/vendor/simplewebauthn-browser.js') return serveFile(res, WEBAUTHN_BROWSER_BUNDLE_DIR, 'index.umd.min.js');
  return serveFile(res, PUBLIC_DIR, urlPath === '/' ? 'home.html' : parts.join('/'), pageOptions);
}

async function handleRequest(req, res) {
  if (!isTrustedRequest(req)) return sendJson(res, 403, { error: 'Forbidden' });
  try {
    await route(req, res);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
  }
}

if (DEV) {
  enableSessionPersistence(path.join(DATA_DIR, 'dev-sessions.json')); // restarts keep you logged in
  watchFrontend({ dashboard: DASHBOARD_DIR, public: PUBLIC_DIR, handbook: HANDBOOK_DIR });
}
initPasskeyAuth(PORT);
discardAllDrafts(); // drafts left from an unfinished "connect account" popup
// Repair accounts connected before onboarding was marked (otherwise `claude` asks to log in again)
for (const account of getAccounts()) {
  if (ensureOnboardingComplete(account)) console.log(`[accounts] marked onboarding complete: ${account.configDir}`);
}

http.createServer(handleRequest).listen(PORT, '127.0.0.1', () => {
  console.log(`Claude account dashboard: http://${CANONICAL_HOST}${DEV ? '  [dev: tự restart + tự tải lại trang]' : ''}`);
});
// Browsers may resolve "localhost" to ::1 first — also listen on IPv6 loopback (optional)
http.createServer(handleRequest).on('error', () => {}).listen(PORT, '::1');
