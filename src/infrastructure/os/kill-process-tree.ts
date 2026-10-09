// Stops a child process together with everything it started. On Windows `proc.kill()` stops only
// that one process (e.g. cmd.exe, leaving `claude` running), so the whole tree is stopped with
// `taskkill /T`. Fire and forget: the process may already be gone.
import { execFile, type ChildProcess } from 'node:child_process';

export function killProcessTree(proc: Pick<ChildProcess, 'pid' | 'kill'> | null | undefined): void {
  if (!proc?.pid) return;
  if (process.platform === 'win32') execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], () => {});
  else proc.kill();
}
