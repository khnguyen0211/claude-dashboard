// Parent/child relations of a process snapshot, safe against PID reuse.
// Windows keeps a dead parent's PID in ParentProcessId, and reuses PIDs: a long-running process can
// then look like the child of a much newer, unrelated process (seen 07/10/2026: explorer.exe as the
// "child" of a cmd.exe started minutes earlier). Walking such links builds false ancestor chains.
// Rule: a parent link counts only when the parent was created no later than the child
// (`CreatedMs`); without creation times (POSIX snapshot) links are taken as they are.
export class ProcessTree {
  #byPid;
  #processes;

  /** @param processes [{ ProcessId, ParentProcessId, CreatedMs? }] */
  constructor(processes) {
    this.#processes = processes;
    this.#byPid = new Map(processes.map((p) => [p.ProcessId, p]));
  }

  /** Validated parent pid, or null (no parent, parent gone, or a reused PID). */
  parentOf(pid) {
    const child = this.#byPid.get(pid);
    const parent = child && this.#byPid.get(child.ParentProcessId);
    if (!parent || parent.ProcessId === pid) return null;
    if (child.CreatedMs && parent.CreatedMs && parent.CreatedMs > child.CreatedMs) return null;
    return parent.ProcessId;
  }

  /** Validated children pids. */
  childrenOf(pid) {
    return this.#processes.filter((p) => p.ProcessId !== pid && this.parentOf(p.ProcessId) === pid).map((p) => p.ProcessId);
  }

  /** `pid` and its validated ancestors. */
  ancestorsOf(pid) {
    const out = new Set();
    for (let cur = pid; cur && !out.has(cur); cur = this.parentOf(cur)) out.add(cur);
    return out;
  }
}
