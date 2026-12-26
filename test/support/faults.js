// The world going wrong, on demand (plan 19 A1): what tests of any feature use to answer "and when it fails / is not known /
// happens twice / stops half-way / the session is over?". Everything here is this test's own: no real Claude, no real home.
// The fake `claude` has its own faults: FAKE_CLAUDE_AGENTS = fail | garbage | split | <JSON> (test/support/fake-claude.mjs).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** A program that is alive and has nothing to do with the app. */
export function liveProcess(cwd) {
  const child = spawn(process.execPath, ['-e', 'console.log(1); setTimeout(() => {}, 60_000)'], { stdio: ['ignore', 'pipe', 'ignore'], ...(cwd ? { cwd } : {}) });
  const started = new Promise((resolve) => child.stdout.once('data', resolve));
  return { pid: child.pid, started, stop: () => new Promise((resolve) => (child.once('exit', resolve), child.kill())) };
}

const lockFile = (dataDir) => path.join(dataDir, 'account-switch.lock');

/** Another process of the app (the CLI) holds the machine lock while `work` runs. */
export async function whileLocked(dataDir, work) {
  const other = liveProcess();
  fs.writeFileSync(lockFile(dataDir), JSON.stringify({ pid: other.pid, purpose: 'switch to x', acquiredAt: new Date().toISOString(), token: 'other' }));
  try {
    return await work(other.pid);
  } finally {
    fs.rmSync(lockFile(dataDir), { force: true });
    await other.stop();
  }
}

/** A program works in `dir` while `work` runs: Windows then refuses to rename or delete the folder. */
export async function whileFolderInUse(dir, work) {
  const other = liveProcess(dir);
  await other.started;
  try {
    return await work();
  } finally {
    await other.stop();
  }
}

/** `claude agents --json` answers `mode` while `work` runs. */
export async function whileAgents(mode, work) {
  process.env.FAKE_CLAUDE_AGENTS = mode;
  try {
    return await work();
  } finally {
    delete process.env.FAKE_CLAUDE_AGENTS;
  }
}

/** The console stays quiet while `work` runs (an expected failure is logged by the app). */
export async function quietly(work) {
  const kept = [console.error, console.warn, console.log];
  [console.error, console.warn, console.log] = [() => {}, () => {}, () => {}];
  try {
    return await work();
  } finally {
    [console.error, console.warn, console.log] = kept;
  }
}
