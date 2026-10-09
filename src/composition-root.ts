// Composition root: the ONE place that creates the dashboard's long-lived objects and wires them
// together (manual dependency injection). No other module keeps hidden module-level state for
// these; tests build the same graph with fakes through `overrides`.
// Transitional: lib/ modules still resolve their own paths from the same environment
// (lib/app-paths.js -> resolveAppPaths), so `paths` here and there always agree.
import path from 'node:path';
import { discardAllDrafts } from '../lib/accounts/account-config-dir-cleanup.js';
import { getAccounts } from '../lib/accounts/account-registry.js';
import { ensureOnboardingComplete } from '../lib/accounts/claude-onboarding-state.js';
import { launchTerminal } from '../lib/accounts/claude-terminal-launcher.js';
import { getClaudeSetupMap } from '../lib/setup-map/claude-setup-map-service.js';
import { HandbookPageStore } from './infrastructure/persistence/handbook-page-store.ts';
import { PasskeyCredentialStore } from './infrastructure/auth/passkey-credential-store.ts';
import { PasskeyService, type WebAuthnLibrary } from './infrastructure/auth/passkey-service.ts';
import { SessionStore } from './infrastructure/auth/session-store.ts';
import { ensureStateMigrated } from './infrastructure/persistence/legacy-app-data-migration.ts';
import { legacyStateLocations, resolveAppPaths, type AppPaths } from './infrastructure/system/app-paths.ts';
import { DiskStaticFiles } from './infrastructure/web/static-file-server.ts';
import { watchFrontendFiles } from './infrastructure/web/frontend-file-watcher.ts';
import {
  createRequestHandler,
  type HttpAuth,
  type RequestHandler,
  type RequestHandlerOptions,
} from './interfaces/http/create-request-handler.ts';
import { DevLiveReload } from './interfaces/http/dev-live-reload.ts';

export interface ServerOverrides {
  /** Session check + step-up verification (tests: no Windows Hello). */
  readonly auth?: HttpAuth;
  readonly webauthn?: WebAuthnLibrary;
  readonly launchTerminal?: RequestHandlerOptions['launchTerminal'];
  readonly sessionControl?: RequestHandlerOptions['sessionControl'];
}

export interface ServerOptions {
  readonly port: number;
  /** `npm run dev`: sessions survive restarts, pages live-reload on frontend changes. */
  readonly dev?: boolean;
  readonly paths?: AppPaths;
  readonly log?: (line: string) => void;
  readonly overrides?: ServerOverrides;
}

export interface ServerApp {
  readonly paths: AppPaths;
  readonly handleRequest: RequestHandler;
  /** Startup work with side effects: data migration, setup code, repairs, dev watcher. */
  start(): void;
}

export function composeServer({
  port,
  dev = false,
  paths = resolveAppPaths(),
  log = console.log,
  overrides = {},
}: ServerOptions): ServerApp {
  const sessions = new SessionStore(dev ? { persistFile: path.join(paths.dataDir, 'dev-sessions.json') } : {});
  const passkeys = new PasskeyService({
    credentials: new PasskeyCredentialStore(path.join(paths.dataDir, 'passkeys.json')),
    origin: `http://localhost:${port}`,
    announce: log,
    ...(overrides.webauthn ? { webauthn: overrides.webauthn } : {}),
  });
  const auth: HttpAuth = overrides.auth ?? {
    isAuthenticated: (req) => sessions.isAuthenticated(req),
    verifyStepUp: (assertion, purpose) => passkeys.verifyAuthentication(assertion, purpose),
  };
  const devReload = dev ? new DevLiveReload() : undefined;
  const sessionControl = overrides.sessionControl;

  const handleRequest = createRequestHandler({
    port,
    dirs: { publicDir: paths.publicDir, dashboardDir: paths.dashboardDir, webauthnBundleDir: paths.webauthnBundleDir },
    staticFiles: new DiskStaticFiles(),
    auth,
    authRoutes: { passkeys, sessions },
    handbook: { pages: new HandbookPageStore(paths.handbookDir), setupMap: getClaudeSetupMap },
    launchTerminal: overrides.launchTerminal ?? launchTerminal,
    ...(sessionControl ? { sessionControl } : {}),
    ...(devReload ? { devReload } : {}),
  });

  return {
    paths,
    handleRequest,
    start() {
      ensureStateMigrated(paths, legacyStateLocations(paths.appRoot), log); // before anything reads state (D3)
      passkeys.start();
      discardAllDrafts(); // drafts left from an unfinished "connect account" popup
      // Accounts connected before onboarding was marked (otherwise `claude` asks to log in again)
      for (const account of getAccounts()) {
        if (ensureOnboardingComplete(account)) log(`[accounts] marked onboarding complete: ${account.configDir}`);
      }
      if (devReload) {
        watchFrontendFiles({ dashboard: paths.dashboardDir, public: paths.publicDir, handbook: paths.handbookDir }, (areas) => {
          for (const area of areas) devReload.notifyChanged(area);
          log(`[dev] file thay đổi (${areas.join(', ')}) → cập nhật trang đang mở`);
        });
      }
    },
  };
}
