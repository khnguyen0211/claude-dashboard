// Shared helpers for the opt-in tests against real Claude Code (test/real-claude/*.real.js).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';

export const SKIP_UNLESS_WINDOWS = process.platform !== 'win32' && 'Windows only';

export const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * Before any test that KILLS a Claude Code it opened on the owner's own account: one short run that is left to finish. Claude renews
 * its token at a start when it is about to end; killed in that second, the old token is used up and the new one was never saved,
 * and the account is signed out (what most likely happened on 26/12/2026 at 15:04). After this run there is nothing to renew for
 * hours. Not signed in, or no answer = the test does not start at all.
 */
export async function renewTokenFirst(target = { envConfigDir: null }) {
  const { code, stdout, stderr } = await new ClaudeCliRunner().run(target, ['-p', '/usage', '--no-session-persistence'], { timeoutMs: 90_000 });
  // Signed out it exits 0 all the same, only without any limit ("Current session: 12% used")
  if (code !== 0 || !/\d+%/.test(stdout)) throw new Error(`Real tests need a signed-in account. claude -p /usage said: ${(stdout || stderr).trim().slice(0, 120)}`);
}

export function killTree(pid) {
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    // already gone
  }
}

/** Temp dir cleanup must never fail a test (a just-stopped process may still hold a handle). */
export function removeDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    // left behind in %TEMP%
  }
}

/** Polls `fn` (sync or async) until it returns a truthy value. */
export async function waitFor(fn, timeoutMs, what) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** The console window opened through `cmd /c start`, found by a marker in its command line. */
export const findWindowShell = (processes, marker) =>
  processes.find((p) => /^powershell(\.exe)?$/i.test(p.Name) && String(p.CommandLine).includes(marker));
