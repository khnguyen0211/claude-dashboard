// Runs the real app (src/composition-root.ts) on a random port with fake collaborators:
// - auth: a switchable session + a step-up check that accepts `{ ok: true }` and records purposes
// - sessionManager: a fixed list of "running Claude Code processes"; stop only records the plan
// - terminal: records login windows (`terminals`) and opened folders (`opened`) instead of opening a window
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

/** ClaudeSessionManager over a fixed process list; stopping records the plan a real stop would run. */
/** `agents`: what `claude agents --json` would add (cwd, sessionId…) per pid. */
/** `unread`: accounts whose sessions could not be asked for (null = the machine's), as the real one reports a failing `claude agents`. */
export function fakeSessionManager(processes = [], agents = []) {
  const manager = {
    processes,
    agents,
    unread: [],
    terminated: [],
    async list() {
      const { buildSessionInventory } = await import('../../src/infrastructure/claude-code/claude-session-inventory.ts');
      return { sessions: buildSessionInventory({ processes: manager.processes, agents: manager.agents, selfPid: process.pid }), unread: manager.unread };
    },
    async stop(sessions) {
      const { planTermination } = await import('../../src/infrastructure/os/termination-plan.ts');
      const plan = planTermination(manager.processes, sessions.map((s) => s.pid), process.pid);
      manager.terminated.push(...plan);
      const closed = new Set(plan.map((s) => s.pid));
      manager.processes = manager.processes.filter((p) => !closed.has(p.ProcessId)); // like the real one: gone from the list
    },
  };
  return manager;
}

/** The computer's folder dialog, answered by the test: `next` is what the owner "picks" (null = cancel). */
export function fakeFolderPicker() {
  return { next: null, starts: [], async pick(start) { this.starts.push(start); return this.next; } };
}

export async function startTestServer({ auth = fakeAuth(), sessionManager = fakeSessionManager(), terminals = [], opened = [], folderPicker = fakeFolderPicker(), openedFiles = [] } = {}) {
  const { composeServer } = await import('../../src/composition-root.ts');
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const terminal = {
    openLogin(target) {
      terminals.push({ id: target.id, envConfigDir: target.envConfigDir });
    },
    async open(request) {
      opened.push(request);
    },
  };
  const stepUp = { verify: (assertion, purpose) => auth.verifyStepUp(assertion, purpose) };
  // The real wiring (composition root) with fakes only where the machine would be touched
  const app = composeServer({ port, log: () => {}, overrides: { auth, stepUp, ...(sessionManager ? { sessionManager } : {}), terminal, folderPicker, fileOpener: { open: (path, app) => openedFiles.push({ path, app }) } } });
  try {
    app.start();
  } catch (err) {
    app.stop(); // a refused startup must not leave the port or app.db open
    await new Promise((resolve) => server.close(resolve));
    throw err;
  }
  server.on('request', app.handleRequest);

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
    port, auth, sessionManager, terminals, opened, folderPicker, openedFiles, request,
    get: (p, opts) => request('GET', p, undefined, opts),
    post: (p, body = {}, opts) => request('POST', p, body, opts),
    close: () => new Promise((resolve) => server.close(() => { app.stop(); resolve(); })),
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
