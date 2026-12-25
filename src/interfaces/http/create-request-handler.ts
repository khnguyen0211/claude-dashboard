// The dashboard's HTTP request handler: guard → API router → pages.
// Public: home page (/), /api/auth/*. Passkey session: /manage/*, every other /api route.
// Every HTML page carries the owner's appearance (appearance-html.ts).
// Collaborators are passed in, so tests run it without Windows Hello, real processes or windows.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DEFAULT_SETTINGS, type Language } from '../../domain/settings/app-settings.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { toErrorResponse } from './http-error-mapper.ts';
import { createRequestGuard } from './request-guard.ts';
import { createRouteContext, Router } from './router.ts';
import { redirect, sendJson, type ServeFileOptions, type StaticFiles } from './http-response.ts';
import { injectLiveReload, type DevLiveReload } from './dev-live-reload.ts';
import { applyAppearance, withAskedLook, type Appearance } from './appearance-html.ts';
import { homePage, uiPage } from './ui-pages.ts';
import { registerAccountRoutes, type AccountRouteDeps } from './controllers/account-routes.ts';
import { registerProjectMemoryRoutes, type ProjectMemoryRouteDeps } from './controllers/project-memory-routes.ts';
import { registerAuthRoutes, type AuthRouteDeps } from './controllers/auth-routes.ts';
import { registerConversationRoutes, type ConversationRouteDeps } from './controllers/conversation-routes.ts';
import { registerProjectRoutes, type ProjectRouteDeps } from './controllers/project-routes.ts';
import { registerSettingsRoutes, type SettingsRouteDeps } from './controllers/settings-routes.ts';
import { registerSystemRoutes, type SystemRouteDeps } from './controllers/system-routes.ts';

export interface StaticDirs {
  /** Served without a session (home page, theme). */
  readonly publicDir: string;
  /** Served under /manage/ with a session only. */
  readonly dashboardDir: string;
  /** @simplewebauthn/browser bundle, served at /vendor/simplewebauthn-browser.js. */
  readonly webauthnBundleDir: string;
}

export interface HttpAuth {
  isAuthenticated(req: IncomingMessage): boolean;
}

export interface RequestHandlerOptions {
  readonly port: number;
  readonly dirs: StaticDirs;
  readonly staticFiles: StaticFiles;
  readonly auth: HttpAuth;
  /** Passkey ceremonies and session cookies behind /api/auth. */
  readonly authRoutes: AuthRouteDeps;
  readonly system: SystemRouteDeps;
  readonly settings: SettingsRouteDeps;
  readonly projects: ProjectRouteDeps;
  readonly conversations: ConversationRouteDeps;
  readonly accounts: AccountRouteDeps;
  readonly projectMemory: ProjectMemoryRouteDeps;
  /** Dev mode (`npm run dev`): live reload script in pages + /__dev/events. */
  readonly devReload?: DevLiveReload;
}

export type RequestHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

function buildRouter({ authRoutes, accounts, projectMemory, system, settings, projects, conversations }: RequestHandlerOptions): Router {
  const router = new Router();
  registerAuthRoutes(router, authRoutes);
  registerAccountRoutes(router, accounts);
  registerProjectMemoryRoutes(router, projectMemory);
  registerSystemRoutes(router, system);
  registerSettingsRoutes(router, settings);
  registerProjectRoutes(router, projects);
  registerConversationRoutes(router, conversations);
  return router;
}

export function createRequestHandler(options: RequestHandlerOptions): RequestHandler {
  const { port, dirs, staticFiles, auth, devReload, settings } = options;
  const canonicalHost = `localhost:${port}`; // WebAuthn needs the "localhost" origin
  const isTrustedRequest = createRequestGuard(port);
  // Every page leaves with the owner's UI, colour mode and language (plans 08, 12), read at each request: a new choice shows on the next load
  const pageOptions = (look: Appearance): ServeFileOptions => ({
    transformHtml: (html) => {
      const page = applyAppearance(html, look);
      return devReload ? injectLiveReload(page) : page;
    },
  });
  const router = buildRouter(options);
  /** The language of an error; a settings store that cannot be read must not hide the error itself. */
  function languageNow(): Language {
    try {
      return settings.settings.get().language;
    } catch {
      return DEFAULT_SETTINGS.language;
    }
  }

  async function handleApi(req: IncomingMessage, res: ServerResponse, urlPath: string): Promise<void> {
    const match = router.match(req.method ?? 'GET', urlPath);
    if (!match) throw new DomainError('ENDPOINT_NOT_FOUND');
    const authenticated = auth.isAuthenticated(req);
    if (match.route.access === 'session' && !authenticated) throw new DomainError('UNAUTHORIZED');
    const result = await match.route.handler(createRouteContext(req, match, authenticated));
    sendJson(res, result.status ?? 200, result.body, result.headers);
  }

  function handlePage(req: IncomingMessage, res: ServerResponse, urlPath: string): void {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
    if (devReload && urlPath === '/__dev/events') return devReload.handleEvents(req, res);
    // Pages opened via 127.0.0.1 move to localhost, where WebAuthn works
    if (req.headers.host !== canonicalHost) return redirect(res, `http://${canonicalHost}${req.url}`);

    const parts = urlPath.split('/').filter(Boolean);
    if (parts[0] === 'manage') {
      if (!auth.isAuthenticated(req)) return redirect(res, '/');
      if (urlPath === '/manage') return redirect(res, '/manage/'); // relative asset paths need the slash
      const saved = settings.settings.get();
      const page = uiPage(saved.ui, parts.slice(1).join('/'));
      if ('redirect' in page) return redirect(res, page.redirect);
      return staticFiles.serve(res, dirs.dashboardDir, page.file, pageOptions(saved));
    }
    if (urlPath === '/vendor/simplewebauthn-browser.js') return staticFiles.serve(res, dirs.webauthnBundleDir, 'index.umd.min.js');
    const saved = settings.settings.get();
    if (urlPath === '/')
      return staticFiles.serve(res, dirs.publicDir, homePage(saved.ui), pageOptions(withAskedLook(saved, req.url ?? '/')));
    return staticFiles.serve(res, dirs.publicDir, parts.join('/'), pageOptions(saved));
  }

  return async function handleRequest(req, res) {
    if (!isTrustedRequest(req)) return sendJson(res, 403, { error: 'Forbidden' });
    const urlPath = (req.url ?? '/').split('?')[0] as string;
    try {
      if (urlPath === '/api' || urlPath.startsWith('/api/')) await handleApi(req, res, urlPath);
      else handlePage(req, res, urlPath);
    } catch (err) {
      // Expected failures -> their status + message in the owner's language; bugs -> 500, details only in the log
      const { status, body } = toErrorResponse(err, languageNow());
      if (res.headersSent) return void res.end();
      sendJson(res, status, body);
    }
  };
}
