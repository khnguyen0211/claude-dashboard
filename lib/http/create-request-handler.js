// The dashboard's HTTP request handler: guard → routing → static files.
// Public: home page (/), theme, /api/auth/*. Protected by passkey session: /manage/*, /api/accounts/*, /api/projects/*, /api/handbook/*.
// Built by a factory so tests can run it on a random port with injected collaborators
// (`auth`, `accountDeps`), without Windows Hello, real processes or console windows.
import { PUBLIC_DIR, DASHBOARD_DIR, WEBAUTHN_BROWSER_BUNDLE_DIR } from '../app-paths.js';
import { sendJson, redirect, serveFile } from './http-helpers.js';
import { createRequestGuard } from './request-guard.js';
import { isAuthenticated } from '../auth/auth-session-store.js';
import { verifyAuthentication } from '../auth/passkey-auth-service.js';
import { injectLiveReload, handleDevEvents } from '../dev/dev-live-reload.js';
import { handleAuthApi } from '../auth/auth-routes.js';
import { handleAccountApi } from '../accounts/account-routes.js';
import { handleProjectApi } from '../memory/project-memory-routes.js';
import { handleHandbookApi } from '../handbook/handbook-routes.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { toErrorResponse } from '../../src/interfaces/http/http-error-mapper.ts';

const DEFAULT_AUTH = { isAuthenticated, verifyAuthentication };

/**
 * @param port        the port the dashboard listens on (request guard + canonical host)
 * @param dev         `npm run dev`: live reload script + /__dev/events
 * @param auth        `{ isAuthenticated(req), verifyAuthentication(assertion, purpose) }`
 * @param accountDeps extra collaborators for /api/accounts (see account-routes.js)
 */
export function createRequestHandler({ port, dev = false, auth = DEFAULT_AUTH, accountDeps = {} }) {
  const canonicalHost = `localhost:${port}`; // WebAuthn needs the "localhost" origin
  const isTrustedRequest = createRequestGuard(port);
  const pageOptions = dev ? { transformHtml: injectLiveReload } : {};
  const protectedApis = {
    accounts: (req, res, rest) => handleAccountApi(req, res, rest, { verifyAuthentication: auth.verifyAuthentication, ...accountDeps }),
    projects: (req, res, rest) => handleProjectApi(req, res, rest, { verifyAuthentication: auth.verifyAuthentication }),
    handbook: (req, res, rest) => handleHandbookApi(req, res, rest),
  };

  async function route(req, res) {
    const urlPath = req.url.split('?')[0];
    const parts = urlPath.split('/').filter(Boolean);

    // APIs
    if (parts[0] === 'api' && parts[1] === 'auth') return handleAuthApi(req, res, parts.slice(2).join('/'));
    if (parts[0] === 'api' && Object.hasOwn(protectedApis, parts[1])) {
      if (!auth.isAuthenticated(req)) throw new DomainError('UNAUTHORIZED');
      return protectedApis[parts[1]](req, res, parts.slice(2));
    }
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
    if (dev && urlPath === '/__dev/events') return handleDevEvents(req, res);

    // Normalize page visits from 127.0.0.1 so WebAuthn works
    if (req.headers.host !== canonicalHost) return redirect(res, `http://${canonicalHost}${req.url}`);

    // Protected dashboard
    if (parts[0] === 'manage') {
      if (!auth.isAuthenticated(req)) return redirect(res, '/');
      if (urlPath === '/manage') return redirect(res, '/manage/'); // relative asset paths need the slash
      return serveFile(res, DASHBOARD_DIR, parts.slice(1).join('/'), pageOptions);
    }

    // Public pages/assets
    if (urlPath === '/vendor/simplewebauthn-browser.js') return serveFile(res, WEBAUTHN_BROWSER_BUNDLE_DIR, 'index.umd.min.js');
    return serveFile(res, PUBLIC_DIR, urlPath === '/' ? 'home.html' : parts.join('/'), pageOptions);
  }

  return async function handleRequest(req, res) {
    if (!isTrustedRequest(req)) return sendJson(res, 403, { error: 'Forbidden' });
    try {
      await route(req, res);
    } catch (err) {
      // Expected failures -> their status + Vietnamese message; bugs -> 500, details only in the log
      const { status, body } = toErrorResponse(err);
      if (res.headersSent) return res.end(); // failed mid-stream (static file): nothing more to send
      sendJson(res, status, body);
    }
  };
}
