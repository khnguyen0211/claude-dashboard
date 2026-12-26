// Cross-process lock backed by a file, so the dashboard server and the `claude-switch` CLI (separate processes) exclude each
// other. The file appears complete (written aside, then linked under its name: only one process can) and names its holder:
// pid, when, and when the machine was started.
// A lock is stale when its holder is gone. The pid alone does not say so: Windows gives the pid of a dead process to another
// program (after a crash in the middle of a switch the lock then looked held for good, and the switch was never recovered,
// plan 18 T3). So: another start of the machine = stale; an old lock = asked when the process with that pid started.
// Not known = held: waiting is safe, two holders are not.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { processStartedAt } from '../os/process-start-time.ts';

export interface LockHolder {
  readonly pid: number;
  readonly purpose: string;
  readonly acquiredAt?: string;
}

interface LockRecord extends LockHolder {
  readonly token: string;
  /** When the machine was started (epoch ms); absent in locks of older versions. */
  readonly bootAt?: number;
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

/** The start time is worked out from the clock: a small correction of the clock is not another start. */
const SAME_START_MS = 5 * 60_000;
/** Work under the lock takes seconds: past this the pid is no longer trusted alone. */
const TRUST_PID_MS = 2 * 60_000;
/** An unreadable file this young may be a lock being made by an older version. */
const BEING_MADE_MS = 10_000;

const defaultIsProcessAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'; // exists but belongs to another user
  }
};

export interface MachineLockOptions {
  readonly isProcessAlive?: (pid: number) => boolean;
  /** When the process with this pid started (epoch ms); null = not known. Only asked about an old lock. */
  readonly startedAt?: (pid: number) => number | null;
  readonly now?: () => number;
  /** When the machine was started (epoch ms). */
  readonly bootAt?: () => number;
}

export class MachineLock {
  readonly #file: string;
  readonly #options: Required<MachineLockOptions>;
  /** Token of an old lock -> is its holder gone (asked once: it costs a PowerShell). */
  readonly #asked = new Map<string, boolean>();

  constructor(file: string, options: MachineLockOptions = {}) {
    this.#file = file;
    this.#options = {
      isProcessAlive: defaultIsProcessAlive,
      startedAt: processStartedAt,
      now: Date.now,
      bootAt: () => Date.now() - os.uptime() * 1000,
      ...options,
    };
  }

  /** Current live holder, or null. Synchronous: safe to check right before a spawn. */
  holder(): LockHolder | null {
    const seen = this.#look();
    if (seen === 'none' || seen === 'broken') return null;
    if (seen === 'busy') return { pid: 0, purpose: 'starting' };
    return this.#isStale(seen) ? null : seen;
  }

  /** Acquire now or throw LockBusyError. */
  acquire(purpose: string): LockHandle {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    const { now, bootAt } = this.#options;
    const token = crypto.randomUUID();
    const record: LockRecord = { pid: process.pid, purpose, acquiredAt: new Date(now()).toISOString(), bootAt: bootAt(), token };
    for (let attempt = 0; attempt < 3; attempt++) {
      if (this.#create(record)) return { release: () => this.#release(token) };
      const holder = this.holder();
      if (holder) throw new LockBusyError(holder);
      this.#clearStale();
    }
    throw new LockBusyError(this.holder() ?? { pid: 0, purpose: 'unknown' });
  }

  /** The lock file under its name, complete from its first moment; false = there is one already. */
  #create(record: LockRecord): boolean {
    const aside = `${this.#file}.${record.token}`;
    fs.writeFileSync(aside, JSON.stringify(record));
    try {
      fs.linkSync(aside, this.#file);
      return true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') return false;
      throw err;
    } finally {
      fs.rmSync(aside, { force: true });
    }
  }

  /**
   * Removes a stale lock. One process at a time, looking again once it is its turn: what was stale a moment ago may have been
   * replaced by a live lock, and removing that one would let two holders in (seen under load, 26/12/2026).
   */
  #clearStale(): void {
    const turn = `${this.#file}.clearing`;
    try {
      fs.closeSync(fs.openSync(turn, 'wx'));
    } catch {
      if (this.#age(turn) > BEING_MADE_MS) fs.rmSync(turn, { force: true }); // left by a process that died right here
      return;
    }
    try {
      // Only what was just read and is stale: "no file" may be a live lock by the time it is removed
      const seen = this.#look();
      if (seen === 'broken' || (typeof seen === 'object' && this.#isStale(seen))) fs.rmSync(this.#file, { force: true });
    } finally {
      fs.rmSync(turn, { force: true });
    }
  }

  #isStale({ pid, bootAt, acquiredAt, token }: LockRecord): boolean {
    const o = this.#options;
    if (!o.isProcessAlive(pid)) return true;
    if (bootAt !== undefined && Math.abs(bootAt - o.bootAt()) > SAME_START_MS) return true;
    const since = acquiredAt ? Date.parse(acquiredAt) : NaN;
    if (Number.isNaN(since) || o.now() - since < TRUST_PID_MS) return false;
    let gone = this.#asked.get(token);
    if (gone === undefined) {
      const started = o.startedAt(pid);
      gone = started !== null && started > since;
      this.#asked.set(token, gone);
    }
    return gone;
  }

  /** busy = there, but it cannot be told yet whose it is: another program has it open, or it is being made. */
  #look(): LockRecord | 'none' | 'broken' | 'busy' {
    let text: string;
    try {
      text = fs.readFileSync(this.#file, 'utf8');
    } catch (err) {
      return (err as NodeJS.ErrnoException).code === 'ENOENT' ? 'none' : 'busy';
    }
    try {
      const record = JSON.parse(text) as LockRecord | null;
      if (record && Number.isInteger(record.pid)) return record;
    } catch {
      // not a lock of this app
    }
    return this.#age() < BEING_MADE_MS ? 'busy' : 'broken';
  }

  /** Age of the file in ms; Infinity without one. */
  #age(file = this.#file): number {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    return stat ? this.#options.now() - stat.mtimeMs : Infinity;
  }

  /** Only the owner (matching token) removes the file. */
  #release(token: string): void {
    const seen = this.#look();
    if (typeof seen === 'object' && seen.token === token) fs.rmSync(this.#file, { force: true });
  }
}
