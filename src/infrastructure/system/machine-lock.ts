// Cross-process lock backed by a file created exclusively ("wx"), so the dashboard server and the
// `claude-switch` CLI (separate processes) exclude each other. The file records the holder's pid:
// a lock whose holder process is gone is stale and is taken over.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface LockHolder {
  readonly pid: number;
  readonly purpose: string;
  readonly acquiredAt?: string;
}

interface LockRecord extends LockHolder {
  readonly token: string;
}

export interface LockHandle {
  release(): void;
}

export class LockBusyError extends Error {
  readonly holder: LockHolder;

  constructor(holder: LockHolder) {
    super(`Lock is held by pid ${holder.pid} (${holder.purpose})`);
    this.name = 'LockBusyError';
    this.holder = holder;
  }
}

const defaultIsProcessAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'; // exists but belongs to another user
  }
};

export class MachineLock {
  readonly #file: string;
  readonly #isProcessAlive: (pid: number) => boolean;

  constructor(file: string, { isProcessAlive = defaultIsProcessAlive }: { isProcessAlive?: (pid: number) => boolean } = {}) {
    this.#file = file;
    this.#isProcessAlive = isProcessAlive;
  }

  /** Current live holder, or null. Synchronous: safe to check right before a spawn. */
  holder(): LockHolder | null {
    const record = this.#read();
    return record && this.#isProcessAlive(record.pid) ? record : null;
  }

  /** Acquire now or throw LockBusyError. */
  acquire(purpose: string): LockHandle {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    const record: LockRecord = { pid: process.pid, purpose, acquiredAt: new Date().toISOString(), token: crypto.randomUUID() };
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        fs.writeFileSync(this.#file, JSON.stringify(record), { flag: 'wx' });
        return { release: () => this.#release(record.token) };
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
        const holder = this.holder();
        if (holder) throw new LockBusyError(holder);
        fs.rmSync(this.#file, { force: true }); // stale: its process is gone
      }
    }
    throw new LockBusyError(this.holder() ?? { pid: 0, purpose: 'unknown' });
  }

  /** Runs `fn` while holding the lock; always releases. */
  async run<T>(purpose: string, fn: () => Promise<T> | T): Promise<T> {
    const handle = this.acquire(purpose);
    try {
      return await fn();
    } finally {
      handle.release();
    }
  }

  /** No lock file, or one being written right now: treated as free (acquire is exclusive anyway). */
  #read(): LockRecord | null {
    try {
      return JSON.parse(fs.readFileSync(this.#file, 'utf8')) as LockRecord;
    } catch {
      return null;
    }
  }

  /** Only the owner (matching token) removes the file. */
  #release(token: string): void {
    if (this.#read()?.token === token) fs.rmSync(this.#file, { force: true });
  }
}
