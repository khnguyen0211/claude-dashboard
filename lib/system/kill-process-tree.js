// Stops a child process started with `shell: true`. On Windows `proc.kill()` would only stop
// cmd.exe and leave `claude` running, so the whole tree is stopped with taskkill. Fire and forget.
import { execFile } from 'node:child_process';

export function killProcessTree(proc) {
  if (!proc?.pid) return;
  if (process.platform === 'win32') execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], () => {});
  else proc.kill();
}
