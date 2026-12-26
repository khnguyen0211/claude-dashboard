// A sandboxed machine on which the app runs as REAL processes (the CLI, the server, one use case on its own), and what must hold
// on it whatever happened: used by test/e2e/. The fake `claude` and a made-up process list stand in for Claude Code.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { APP_ROOT, Sandbox, readJson } from './sandbox.js';

const PRELOAD = new URL('./die-at-write.mjs', import.meta.url).href;
const RUNNING = { ProcessId: 4242, ParentProcessId: 1, Name: 'claude.exe', ExecutablePath: 'C:\\u\\.local\\bin\\claude.exe', CommandLine: 'claude', CreatedMs: 1 };

/** `accounts` as Sandbox.seed takes them; `running`: Claude Code processes on the machine. */
export function machine(accounts, { running = [RUNNING] } = {}) {
  const sandbox = new Sandbox();
  sandbox.seed(accounts);
  const fixture = path.join(sandbox.root, 'processes.json');
  fs.writeFileSync(fixture, JSON.stringify({ processes: running }));
  const start = (args, env = {}) =>
    spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', PRELOAD, ...args], {
      cwd: APP_ROOT, env: { ...sandbox.env(), CAD_PROCESS_FIXTURE: fixture, DIE_UNDER: sandbox.root, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
    });
  const run = (args, env) =>
    new Promise((resolve) => {
      const child = start(args, env);
      let out = '';
      for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text) => (out += text));
      child.on('close', (code) => resolve({ code, out }));
    });
  return {
    sandbox,
    cli: (args, env) => run([path.join('scripts', 'claude-switch.mjs'), ...args], env),
    /** Runs `body` (a module's text) with `app` = the real use cases; Windows Hello says yes. */
    useCase: (body, env) => run(['--input-type=module', '-e', `
      const { composeAppServices } = await import(${JSON.stringify(new URL('../../src/composition/app-services.ts', import.meta.url).href)});
      const { resolveAppPaths } = await import(${JSON.stringify(new URL('../../src/infrastructure/system/app-paths.ts', import.meta.url).href)});
      const app = composeAppServices({ paths: resolveAppPaths(), stepUp: { verify: async () => {} } });
      ${body}
      app.dispose();`], env),
    server: () => startServer(sandbox, start),
    dispose: () => sandbox.dispose(),
  };
}

const freePort = () =>
  new Promise((resolve) => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

/** `server.js` as the owner runs it; a session as `npm run dev` keeps them (its hash in a file), so no Windows Hello is needed. */
async function startServer(sandbox, start) {
  const [port, token, now] = [await freePort(), crypto.randomBytes(16).toString('hex'), Date.now()];
  sandbox.writeFile(path.join(sandbox.dataDir, 'dev-sessions.json'), { [crypto.createHash('sha256').update(token).digest('hex')]: { createdAt: now, lastSeen: now } });
  const child = start(['server.js', '--dev'], { PORT: String(port) });
  let out = '';
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text) => (out += text));
  const ask = async (method, url, body) => {
    const res = await fetch(`http://localhost:${port}${url}`, {
      method, headers: { Cookie: `cad_session=${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, body: await res.json() };
  };
  for (let i = 0; !out.includes('Claude account dashboard:'); i++) {
    if (child.exitCode !== null || i > 300) throw new Error(`the server did not start:\n${out}`);
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    get: (url) => ask('GET', url),
    post: (url, body = {}) => ask('POST', url, body),
    output: () => out,
    /** As the Task Manager does it. */
    kill: () => new Promise((resolve) => (child.exitCode === null ? child.on('close', resolve).kill('SIGKILL') : resolve())),
  };
}

/** Where on the whole disk of the sandbox each account's token is written. */
export function tokenPlaces(sandbox, uuids) {
  const places = Object.fromEntries(uuids.map((uuid) => [uuid, []]));
  for (const e of fs.readdirSync(sandbox.root, { withFileTypes: true, recursive: true })) {
    if (!e.isFile() || e.name.startsWith('app.db')) continue;
    const file = path.join(e.parentPath, e.name);
    const text = fs.readFileSync(file, 'utf8');
    for (const uuid of uuids) if (text.includes(`rt-${uuid}`)) places[uuid].push(path.relative(sandbox.root, file).replaceAll('\\', '/'));
  }
  return places;
}

/** Every token in exactly one place, ~/.claude one whole account, nothing pending. Returns the active account's uuid. */
export function checkWhole(sandbox, uuids, label) {
  const places = tokenPlaces(sandbox, uuids);
  assert.deepEqual(Object.values(places).map((p) => p.length), uuids.map(() => 1), `${label}: each token in one place: ${JSON.stringify(places)}`);
  const active = readJson(sandbox.live.stateFile).oauthAccount.accountUuid;
  assert.deepEqual(places[active], ['home/.claude/.credentials.json'], `${label}: ~/.claude names the account whose token it has`);
  // The lock of a process that is gone may still lie there: nobody takes it for a live one (switching again proves it)
  const data = fs.readdirSync(sandbox.dataDir).filter((n) => /\.clearing|\.tmp$/.test(n));
  const journal = path.join(sandbox.dataDir, 'operations');
  assert.deepEqual([data, fs.existsSync(journal) ? fs.readdirSync(journal) : []], [[], []], `${label}: nothing pending`);
  return active;
}
