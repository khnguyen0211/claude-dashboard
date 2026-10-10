// The machine-wide switch lock (MachineLockPort) over a lock file in the data folder. A busy lock is
// SWITCH_ALREADY_RUNNING; `assertFree` is the synchronous check ClaudeCliRunner runs before any
// `claude` that could refresh a token (SWITCH_IN_PROGRESS while a switch moves tokens).
import path from 'node:path';
import type { LockHandle, LockHolder, MachineLockPort } from '../../application/ports/machine-lock.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { LockBusyError, MachineLock } from './machine-lock.ts';

export const SWITCH_LOCK_FILE = 'account-switch.lock';

export class SwitchLock implements MachineLockPort {
  readonly #lock: MachineLock;

  constructor(dataDir: string, lock = new MachineLock(path.join(dataDir, SWITCH_LOCK_FILE))) {
    this.#lock = lock;
  }

  acquire(purpose: string): LockHandle {
    try {
      return this.#lock.acquire(purpose);
    } catch (err) {
      if (err instanceof LockBusyError) throw new DomainError('SWITCH_ALREADY_RUNNING', { pid: err.holder.pid }, { cause: err });
      throw err;
    }
  }

  holder(): LockHolder | null {
    return this.#lock.holder();
  }

  assertFree(): void {
    if (this.#lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
  }
}
