// Executes a termination plan (see termination-plan.ts) and waits until every planned process is
// gone. `tree: false` stops only that process (an ancestor of the one doing the stopping).
import { DomainError } from '../../domain/shared/domain-error.ts';
import { runForOutput } from './process-list.ts';
import type { TerminationStep } from './termination-plan.ts';

const POLL_MS = 200;

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Throws SESSIONS_NOT_STOPPED when a process outlives `timeoutMs`. */
export async function terminateProcesses(
  steps: readonly TerminationStep[],
  { timeoutMs = 8000 }: { timeoutMs?: number } = {},
): Promise<void> {
  for (const { pid, tree } of steps) {
    try {
      if (process.platform === 'win32') await runForOutput('taskkill', ['/PID', String(pid), ...(tree ? ['/T'] : []), '/F']);
      else process.kill(pid, 'SIGTERM');
    } catch {
      // already exited, or killed with an earlier tree
    }
  }
  const deadline = Date.now() + timeoutMs;
  while (steps.some((s) => isProcessAlive(s.pid))) {
    if (Date.now() > deadline) throw new DomainError('SESSIONS_NOT_STOPPED');
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
