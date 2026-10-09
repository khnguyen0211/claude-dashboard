// Shared helpers for the opt-in tests against real Claude Code (test/real-claude/*.real.js).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export const SKIP_UNLESS_WINDOWS = process.platform !== 'win32' && 'Windows only';

export const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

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
