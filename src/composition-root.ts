// Composition root of the dashboard server: the ONE place that creates the long-lived objects and wires
// them together (manual dependency injection). The application graph itself (use cases, adapters) is
// shared with the CLI: composition/app-services.ts. Tests build the same graph with fakes (`overrides`).
import path from 'node:path';
import type { ClaudeSessionManager } from './application/ports/claude-session-manager.ts';
import type { StepUpVerifier } from './application/ports/step-up.ts';
import type { TerminalLauncher } from './application/ports/terminal-launcher.ts';
import type { FolderPicker } from './application/ports/folder-picker.ts';
import type { FileOpener } from './application/ports/project-files.ts';
import { composeAppServices } from './composition/app-services.ts';
import { startupRecovery } from './composition/startup.ts';
import { PasskeyCredentialStore } from './infrastructure/auth/passkey-credential-store.ts';
import { PasskeyService, type WebAuthnLibrary } from './infrastructure/auth/passkey-service.ts';
import { SessionStore } from './infrastructure/auth/session-store.ts';
import { resolveAppPaths, type AppPaths } from './infrastructure/system/app-paths.ts';
import { watchFrontendFiles } from './infrastructure/web/frontend-file-watcher.ts';
import { DiskStaticFiles } from './infrastructure/web/static-file-server.ts';
import { createRequestHandler, type HttpAuth, type RequestHandler } from './interfaces/http/create-request-handler.ts';
import { DevLiveReload } from './interfaces/http/dev-live-reload.ts';

export interface ServerOverrides {
  /** Session check (tests: no Windows Hello). */
  readonly auth?: HttpAuth;
  /** Step-up check of sensitive use cases (tests: no Windows Hello). */
  readonly stepUp?: StepUpVerifier;
  readonly webauthn?: WebAuthnLibrary;
  readonly sessionManager?: ClaudeSessionManager;
  readonly terminal?: TerminalLauncher;
  readonly folderPicker?: FolderPicker;
  readonly fileOpener?: FileOpener;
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
  /** Startup work with side effects: data migration, crashed-switch recovery, setup code, repairs, dev watcher. */
  start(): void;
  /** Releases app.db (tests; the process exit releases it otherwise). */
  stop(): void;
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
  const auth: HttpAuth = overrides.auth ?? { isAuthenticated: (req) => sessions.isAuthenticated(req) };
  const stepUp: StepUpVerifier = overrides.stepUp ?? { verify: (assertion, purpose) => passkeys.verifyAuthentication(assertion, purpose) };
  const app = composeAppServices({
    paths,
    stepUp,
    ...(overrides.sessionManager ? { sessionManager: overrides.sessionManager } : {}),
    ...(overrides.terminal ? { terminal: overrides.terminal } : {}),
    ...(overrides.folderPicker ? { folderPicker: overrides.folderPicker } : {}),
    ...(overrides.fileOpener ? { fileOpener: overrides.fileOpener } : {}),
  });
  const devReload = dev ? new DevLiveReload() : undefined;

  const handleRequest = createRequestHandler({
    port,
    dirs: { publicDir: paths.publicDir, dashboardDir: paths.dashboardDir, webauthnBundleDir: paths.webauthnBundleDir },
    staticFiles: new DiskStaticFiles(),
    auth,
    authRoutes: { passkeys, sessions },
    accounts: app,
    projectMemory: app,
    system: app,
    settings: app,
    projects: app,
    conversations: app,
    ...(devReload ? { devReload } : {}),
  });

  return {
    paths,
    handleRequest,
    start() {
      startupRecovery(paths, app, log); // data migration, JSON → app.db, crashed switch: before anything reads state
      passkeys.start();
      app.connect.discardAll(); // drafts left from an unfinished "connect account" popup
      app.markVaultsOnboarded(); // vault logins made before onboarding was marked
      void app.warmUpTokenUsage().then(() => app.warmUpConversations()); // first page load: token usage parsed, then conversations indexed
      if (devReload) {
        watchFrontendFiles({ dashboard: paths.dashboardDir, public: paths.publicDir }, (areas) => {
          for (const area of areas) devReload.notifyChanged(area);
          log(`[dev] files changed (${areas.join(', ')}) → updating the open pages`);
        });
      }
    },
    stop() {
      app.dispose();
    },
  };
}
