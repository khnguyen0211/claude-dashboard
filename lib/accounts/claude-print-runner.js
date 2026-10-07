// Runs one non-interactive `claude -p ... --output-format json` as an account, hidden and
// in the OS temp dir (no project CLAUDE.md, no window), and resolves with Claude's JSON result.
// Shared by the Activate button ("Hi") and the limits reader ("/usage").
import os from 'node:os';
import { spawn, execFile } from 'node:child_process';
import { claudeEnvFor } from './claude-cli-env.js';

/**
 * `args` must be fixed strings (spawned through a shell: `claude` is a .cmd shim on Windows).
 * Rejects with Claude's own message when the result is an error (not logged in, limit reached…).
 */
export function runClaudePrint(account, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const proc = spawn('claude', [...args, '--output-format', 'json'], {
      env: claudeEnvFor(account), cwd: os.tmpdir(), shell: true, windowsHide: true,
    });
    let out = '';
    let err = '';
    proc.stdout.on('data', (c) => { out += c; });
    proc.stderr.on('data', (c) => { err = (err + c).slice(-2000); });
    const timer = setTimeout(() => {
      // shell:true -> kill the whole tree, not just cmd.exe
      if (process.platform === 'win32') execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], () => {});
      else proc.kill();
      reject(new Error(`Claude không phản hồi sau ${Math.round(timeoutMs / 1000)} giây`));
    }, timeoutMs);
    proc.on('error', (e) => { clearTimeout(timer); reject(e); });
    proc.on('close', () => {
      clearTimeout(timer);
      let result;
      try { result = JSON.parse(out.trim().split('\n').pop()); } catch {
        return reject(new Error((err || out).trim().slice(0, 300) || 'Claude không trả kết quả'));
      }
      if (result.is_error) return reject(new Error(String(result.result || result.subtype || 'Claude báo lỗi').slice(0, 300)));
      resolve(result);
    });
  });
}
