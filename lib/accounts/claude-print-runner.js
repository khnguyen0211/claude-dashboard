// Runs one non-interactive `claude -p ... --output-format json` as an account, hidden and
// in the OS temp dir (no project CLAUDE.md, no window), and resolves with Claude's JSON result.
// Shared by the Activate button ("Hi") and the limits reader ("/usage").
// Refuses to start while an account switch runs: the process could refresh and write back a token.
import os from 'node:os';
import { spawn } from 'node:child_process';
import { claudeEnvFor } from './claude-cli-env.js';
import { assertNoSwitchInProgress } from './account-switch-lock.js';
import { killProcessTree } from '../../src/infrastructure/os/kill-process-tree.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

/**
 * `args` must be fixed strings (spawned through a shell: `claude` is a .cmd shim on Windows).
 * Rejects with Claude's own message when the result is an error (not logged in, limit reached…).
 */
export function runClaudePrint(account, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    assertNoSwitchInProgress(); // checked synchronously right before the spawn (a throw here rejects)
    // Same rule as every launch: never stop at a permission prompt (a -p run cannot answer one)
    const proc = spawn('claude', [...args, SKIP_PERMISSIONS_FLAG, '--output-format', 'json'], {
      env: claudeEnvFor(account), cwd: os.tmpdir(), shell: true, windowsHide: true,
    });
    let out = '';
    let err = '';
    proc.stdout.on('data', (c) => { out += c; });
    proc.stderr.on('data', (c) => { err = (err + c).slice(-2000); });
    const timer = setTimeout(() => {
      killProcessTree(proc);
      reject(new DomainError('CLAUDE_TIMEOUT', { seconds: Math.round(timeoutMs / 1000) }));
    }, timeoutMs);
    proc.on('error', (e) => { // e.g. `claude` not found
      clearTimeout(timer);
      reject(new DomainError('CLAUDE_FAILED', { detail: e.message }, { cause: e }));
    });
    proc.on('close', () => {
      clearTimeout(timer);
      let result;
      try { result = JSON.parse(out.trim().split('\n').pop()); } catch {
        return reject(new DomainError('CLAUDE_FAILED', { detail: (err || out).trim().slice(0, 300) }));
      }
      if (result.is_error) return reject(new DomainError('CLAUDE_FAILED', { detail: String(result.result || result.subtype || 'Claude báo lỗi').slice(0, 300) }));
      resolve(result);
    });
  });
}
