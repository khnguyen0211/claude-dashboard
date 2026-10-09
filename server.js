// Local-only dashboard server for multiple Claude Code accounts: boot (startup repairs, dev mode)
// and listening. The request handling itself is lib/http/create-request-handler.js.
import http from 'node:http';
import path from 'node:path';
import { PUBLIC_DIR, DASHBOARD_DIR, HANDBOOK_DIR, DATA_DIR } from './lib/app-paths.js';
import { createRequestHandler } from './lib/http/create-request-handler.js';
import { enableSessionPersistence } from './lib/auth/auth-session-store.js';
import { watchFrontend } from './lib/dev/dev-live-reload.js';
import { initPasskeyAuth } from './lib/auth/passkey-auth-service.js';
import { discardAllDrafts } from './lib/accounts/account-config-dir-cleanup.js';
import { getAccounts } from './lib/accounts/account-registry.js';
import { ensureOnboardingComplete } from './lib/accounts/claude-onboarding-state.js';

const PORT = Number(process.env.PORT) || 4317;
// `npm run dev`: node --watch restarts on server code changes; pages live-reload on frontend changes
const DEV = process.argv.includes('--dev');
const handleRequest = createRequestHandler({ port: PORT, dev: DEV });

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
  console.log(`Claude account dashboard: http://localhost:${PORT}${DEV ? '  [dev: tự restart + tự tải lại trang]' : ''}`);
});
// Browsers may resolve "localhost" to ::1 first — also listen on IPv6 loopback (optional)
http.createServer(handleRequest).on('error', () => {}).listen(PORT, '::1');
