// A lock shared by every process of this app on the machine (dashboard server and `claude-switch`
// CLI): held for a whole account switch; while held, nothing may start a `claude` that could
// refresh a token. A lock whose holder process died is free again.

export interface LockHolder {
  readonly pid: number;
  readonly purpose: string;
}

export interface LockHandle {
  release(): void;
}

export interface MachineLockPort {
  /** Acquire now, or throw SWITCH_ALREADY_RUNNING. */
  acquire(purpose: string): LockHandle;
  /** The live holder, or null. Synchronous: safe to check right before a spawn. */
  holder(): LockHolder | null;
}
