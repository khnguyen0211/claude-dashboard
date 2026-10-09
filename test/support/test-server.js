// Runs the real request handler on a random port with fake collaborators:
// - auth: a switchable session + a step-up check that accepts `{ ok: true }` and records purposes
// - sessionControl: a fixed list of "running Claude Code processes"; terminate only records steps
// - launchTerminal: records calls instead of opening a console window
// Import AFTER Sandbox#activate(): the app reads its data paths at import time.
import http from 'node:http';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

export function fakeAuth() {
  const auth = {
    authenticated: true,
    stepUps: [], // purposes of every step-up verification attempted
    isAuthenticated: () => auth.authenticated,
    async verifyStepUp(assertion, purpose) {
      auth.stepUps.push(purpose);
      if (!assertion?.id && !assertion?.ok) throw new DomainError('STEP_UP_REQUIRED');
      return true;
    },
  };
  return auth;
}

/** A Claude Code process record as Get-CimInstance returns it. */
export const claudeProcess = (pid, parent = 1) => ({
  ProcessId: pid, ParentProcessId: parent, Name: 'claude.exe', ExecutablePath: 'C:\\Users\\u\\.local\\bin\\claude.exe', CommandLine: 'claude', CreatedMs: 1000 + pid,
});

export function fakeSessionControl(processes = []) {
  const control = {
    processes,
    terminated: [],
    async list() {
      const { buildSessionInventory } = await import('../../lib/accounts/claude-session-inventory.js');
      return { sessions: buildSessionInventory({ processes: control.processes, agents: [], selfPid: process.pid }), processes: control.processes, agentsError: null };
    },
    async terminate(steps) {
      control.terminated.push(...steps);
    },
  };
  return control;
}

export async function startTestServer({ auth = fakeAuth(), sessionControl = fakeSessionControl(), terminals = [] } = {}) {
  const { createRequestHandler } = await import('../../src/interfaces/http/create-request-handler.ts');
  const { PUBLIC_DIR, DASHBOARD_DIR, WEBAUTHN_BROWSER_BUNDLE_DIR } = await import('../../lib/app-paths.js');
  const { DiskStaticFiles } = await import('../../src/infrastructure/web/static-file-server.ts');
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const launchTerminal = (account, mode, cwd) => {
    terminals.push({ id: account.id, mode, cwd });
    return { mode, cwd: cwd || null, title: `Claude - ${account.profile?.email || account.id}` };
  };
  const dirs = { publicDir: PUBLIC_DIR, dashboardDir: DASHBOARD_DIR, webauthnBundleDir: WEBAUTHN_BROWSER_BUNDLE_DIR };
  server.on('request', createRequestHandler({ port, dirs, staticFiles: new DiskStaticFiles(), auth, sessionControl, launchTerminal }));

  /** → { status, headers, body } (body parsed when JSON). `rawBody` sends a string as is (malformed JSON tests). */
  function request(method, urlPath, body, { host = `localhost:${port}`, headers = {}, rawBody } = {}) {
    return new Promise((resolve, reject) => {
      const payload = rawBody ?? (body === undefined ? null : JSON.stringify(body));
      const req = http.request({
        host: '127.0.0.1', port, method, path: urlPath,
        headers: { Host: host, ...(payload ? { 'Content-Type': 'application/json' } : {}), ...headers },
      }, (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          let parsed = raw;
          if (String(res.headers['content-type']).startsWith('application/json')) parsed = JSON.parse(raw);
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      });
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  return {
    port, auth, sessionControl, terminals, request,
    get: (p, opts) => request('GET', p, undefined, opts),
    post: (p, body = {}, opts) => request('POST', p, body, opts),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Polls `fn` until it returns a truthy value. */
export async function waitFor(fn, what, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}
