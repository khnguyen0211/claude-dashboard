// Local-only dashboard server for multiple Claude Code accounts: boot (startup repairs, dev mode)
// and listening. The request handling itself is src/interfaces/http/create-request-handler.ts.
import http from 'node:http';
import path from 'node:path';
import { APP_PATHS, PUBLIC_DIR, DASHBOARD_DIR, HANDBOOK_DIR, DATA_DIR, WEBAUTHN_BROWSER_BUNDLE_DIR } from './lib/app-paths.js';
import { legacyStateLocations } from './src/infrastructure/system/app-paths.ts';
import { ensureStateMigrated } from './src/infrastructure/persistence/legacy-app-data-migration.ts';
import { createRequestHandler } from './src/interfaces/http/create-request-handler.ts';
import { DevLiveReload } from './src/interfaces/http/dev-live-reload.ts';
import { DiskStaticFiles } from './src/infrastructure/web/static-file-server.ts';
import { watchFrontendFiles } from './src/infrastructure/web/frontend-file-watcher.ts';
import { enableSessionPersistence, isAuthenticated } from './lib/auth/auth-session-store.js';
import { initPasskeyAuth, verifyAuthentication } from './lib/auth/passkey-auth-service.js';
import { launchTerminal } from './lib/accounts/claude-terminal-launcher.js';
import { discardAllDrafts } from './lib/accounts/account-config-dir-cleanup.js';
import { getAccounts } from './lib/accounts/account-registry.js';
import { ensureOnboardingComplete } from './lib/accounts/claude-onboarding-state.js';

// Before anything reads state: move it out of the app folder once (plan 02 D3)
ensureStateMigrated(APP_PATHS, legacyStateLocations(), console.log);

const PORT = Number(process.env.PORT) || 4317;
// `npm run dev`: node --watch restarts on server code changes; pages live-reload on frontend changes
const DEV = process.argv.includes('--dev');
const devReload = DEV ? new DevLiveReload() : undefined;
const handleRequest = createRequestHandler({
  port: PORT,
  dirs: { publicDir: PUBLIC_DIR, dashboardDir: DASHBOARD_DIR, webauthnBundleDir: WEBAUTHN_BROWSER_BUNDLE_DIR },
  staticFiles: new DiskStaticFiles(),
  auth: { isAuthenticated, verifyStepUp: verifyAuthentication },
  launchTerminal,
  devReload,
});

if (devReload) {
  enableSessionPersistence(path.join(DATA_DIR, 'dev-sessions.json')); // restarts keep you logged in
  watchFrontendFiles({ dashboard: DASHBOARD_DIR, public: PUBLIC_DIR, handbook: HANDBOOK_DIR }, (areas) => {
    for (const area of areas) devReload.notifyChanged(area);
    console.log(`[dev] file thay đổi (${areas.join(', ')}) → cập nhật trang đang mở`);
  });
}
initPasskeyAuth(PORT);
discardAllDrafts(); // drafts left from an unfinished "connect account" popup
// Repair accounts connected before onboarding was marked (otherwise `claude` asks to log in again)
for (const account of getAccounts()) {
  if (ensureOnboardingComplete(account)) console.log(`[accounts] marked onboarding complete: ${account.configDir}`);
}

http.createServer(handleRequest).listen(PORT, '127.0.0.1', () => {
  console.log(`Claude account dashboard: http://localhost:${PORT}${DEV ? '  [dev: tự restart + tự tải lại trang]' : ''}`);
});
// Browsers may resolve "localhost" to ::1 first — also listen on IPv6 loopback (optional)
http.createServer(handleRequest).on('error', () => {}).listen(PORT, '::1');
