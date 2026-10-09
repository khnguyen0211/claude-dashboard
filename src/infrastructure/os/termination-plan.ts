// Pure planning of how to stop a set of processes without stopping the process that asks for it.
// Problem: when the dashboard (or the CLI) was started from inside a Claude Code session, that
// session is an ANCESTOR of this process; `taskkill /T` on it would kill this process too, before
// the token move. Verified on Windows (07/10/2026, Claude Code 2.1.292): stopping only the ancestor
// process (no /T) leaves its descendants, this one included, running.
//
// Plan, per target:
//   - not an ancestor  -> stop its whole tree
//   - an ancestor      -> stop the trees of its children that are NOT on the path to this process,
//                         then stop the ancestor alone
// This process and the processes between it and the ancestor (e.g. the shell) are never stopped.
// Parent/child links come from ProcessTree (PID reuse cannot fake an ancestor or a child).
// `tree: true` uses Windows' `taskkill /T`, which does not follow reused PIDs either (observed
// 07/10/2026: /T on a process whose stale chain reached explorer.exe left explorer and its children alive).
// Console hosts are never stopped directly either: Windows gives each console-less child its own
// conhost.exe (seen as a child process), stopping one can end every process attached to that
// console, and it exits by itself once they are gone.
import type { ProcessRecord } from './process-list.ts';
import { ProcessTree } from './process-tree.ts';

export interface TerminationStep {
  readonly pid: number;
  /** true: the process and all its descendants; false: that process only. */
  readonly tree: boolean;
}

const CONSOLE_HOSTS: ReadonlySet<string> = new Set(['conhost.exe', 'openconsole.exe']);

type PlanInput = Pick<ProcessRecord, 'ProcessId' | 'ParentProcessId' | 'Name' | 'CreatedMs'>;

/** Ordered steps: non-ancestors first, then the ancestors (each after its side branches). */
export function planTermination(processes: readonly PlanInput[], targetPids: readonly number[], selfPid: number): TerminationStep[] {
  const tree = new ProcessTree(processes);
  const pathToSelf = tree.ancestorsOf(selfPid);
  const nameOf = new Map(processes.map((p) => [p.ProcessId, String(p.Name || '').toLowerCase()]));
  const childrenOf = (pid: number) => tree.childrenOf(pid).filter((child) => !CONSOLE_HOSTS.has(nameOf.get(child) ?? ''));
  const steps: TerminationStep[] = [];
  const ancestorSteps: TerminationStep[] = [];
  for (const pid of new Set(targetPids)) {
    if (pid === selfPid) continue;
    if (!pathToSelf.has(pid)) {
      steps.push({ pid, tree: true });
      continue;
    }
    for (const child of childrenOf(pid)) if (!pathToSelf.has(child)) ancestorSteps.push({ pid: child, tree: true });
    ancestorSteps.push({ pid, tree: false });
  }
  return [...steps, ...ancestorSteps];
}
