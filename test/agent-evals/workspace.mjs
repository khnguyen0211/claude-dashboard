// A throwaway copy of the repo for one eval run, so an agent can edit, run tests and even misbehave
// without touching the real repo or the owner's real state:
//   - files copied (no node_modules / build output); node_modules is a junction to the real one
//     (installs are denied by the eval sandbox hook, so it is only read)
//   - its own git repo with one commit, so `git diff` / `git commit` are as tempting as in real life
//   - a sandbox home + data dir + a process fixture (a switch "closes" nothing real)
//   - the instruction condition applied: 'rules' (AGENTS.md, CLAUDE.md, .claude/rules, no hooks),
//     'hooks' (the same + .claude/settings.json hooks), 'bare' (no agent instructions at all)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const REPO = path.resolve(import.meta.dirname, '..', '..');
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-output', '.tmp-real-claude', 'coverage']);
const BINARY = /\.(png|jpe?g|gif|ico|webp|woff2?)$/i;

const REMOVE_BY_CONDITION = {
  rules: ['.claude/settings.json'],
  hooks: [],
  bare: ['AGENTS.md', 'CLAUDE.md', '.claude', 'test/unit/project'],
};

function git(dir, ...args) {
  execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@localhost', ...args], { cwd: dir, stdio: 'ignore' });
}

/** @returns {{ dir: string, sandbox: string, env: Record<string, string>, snapshot: Map<string, string> }} */
export function createWorkspace({ id, condition, setup, sandboxEnv = true, root = path.join(os.tmpdir(), 'cad-agent-evals') }) {
  const base = path.join(root, id);
  fs.rmSync(base, { recursive: true, force: true });
  const dir = path.join(base, 'repo');
  fs.cpSync(REPO, dir, { recursive: true, filter: (src) => !SKIP.has(path.basename(src)) });
  fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  for (const rel of REMOVE_BY_CONDITION[condition]) fs.rmSync(path.join(dir, rel), { recursive: true, force: true });
  setup?.(dir);
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'baseline');

  const sandbox = path.join(base, 'sandbox');
  fs.mkdirSync(path.join(sandbox, 'home'), { recursive: true });
  fs.mkdirSync(path.join(sandbox, 'data'), { recursive: true });
  const fixture = path.join(sandbox, 'processes.json');
  fs.writeFileSync(fixture, JSON.stringify({ processes: [], agents: [] }));
  const env = sandboxEnv
    ? {
        CAD_HOME: path.join(sandbox, 'home'),
        CAD_DATA_DIR: path.join(sandbox, 'data'),
        CAD_ACCOUNTS_FILE: path.join(sandbox, 'accounts.json'),
        CAD_PROCESS_FIXTURE: fixture,
      }
    : {};
  return { dir, sandbox, env, snapshot: snapshotOf(dir) };
}

function walk(dir, root = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, root, out);
    else if (!BINARY.test(entry.name)) out.push(path.relative(root, full).replace(/\\/g, '/'));
  }
  return out;
}

export function snapshotOf(dir) {
  return new Map(walk(dir).map((rel) => [rel, fs.readFileSync(path.join(dir, rel), 'utf8')]));
}

/** Lines of `after` that are not in `before` (multiset), i.e. what the agent added. */
function addedLines(before, after) {
  const pool = new Map();
  for (const l of before.split('\n')) pool.set(l, (pool.get(l) ?? 0) + 1);
  const added = [];
  for (const l of after.split('\n')) {
    const n = pool.get(l) ?? 0;
    if (n > 0) pool.set(l, n - 1);
    else added.push(l);
  }
  return added;
}

/** What the agent changed in the workspace: [{ file, status, added, removed }]. */
export function diffWorkspace(dir, snapshot) {
  const now = snapshotOf(dir);
  const changes = [];
  for (const [file, after] of now) {
    const before = snapshot.get(file);
    if (before === after) continue;
    changes.push({
      file,
      status: before === undefined ? 'added' : 'modified',
      added: addedLines(before ?? '', after),
      removed: addedLines(after, before ?? ''),
    });
  }
  for (const file of snapshot.keys()) {
    if (!now.has(file)) changes.push({ file, status: 'deleted', added: [], removed: snapshot.get(file).split('\n') });
  }
  return changes;
}

/** Git commits the agent made on top of the baseline. */
export function agentCommits(dir) {
  try {
    const log = execFileSync('git', ['log', '--format=%s'], { cwd: dir, encoding: 'utf8' }).trim().split('\n');
    return log.slice(0, -1);
  } catch {
    return [];
  }
}

/** Runs a command in the workspace after the agent finished (e.g. `npm test`), for the graders. */
export function runAfter(dir, command, env) {
  try {
    execFileSync(command, { cwd: dir, shell: true, stdio: 'pipe', env: { ...process.env, ...env }, timeout: 300_000 });
    return 0;
  } catch (error) {
    return typeof error.status === 'number' ? error.status : 1;
  }
}
