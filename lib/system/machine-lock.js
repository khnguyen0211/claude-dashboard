// Cross-process lock backed by a file created exclusively ("wx"), so the dashboard server and the
// `claude-switch` CLI (separate processes) exclude each other. The file records the holder's pid:
// a lock whose holder process is gone is stale and is taken over.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class LockBusyError extends Error {
  constructor(holder) {
    super(`Lock is held by pid ${holder.pid} (${holder.purpose})`);
    this.name = 'LockBusyError';
    this.holder = holder;
  }
}

const defaultIsProcessAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM'; // exists but belongs to another user
  }
};

export class MachineLock {
  #file;
  #isProcessAlive;

  constructor(file, { isProcessAlive = defaultIsProcessAlive } = {}) {
    this.#file = file;
    this.#isProcessAlive = isProcessAlive;
  }

  /** Current live holder `{ pid, purpose, acquiredAt }`, or null. Synchronous: safe to check right before a spawn. */
  holder() {
    let record;
    try {
      record = JSON.parse(fs.readFileSync(this.#file, 'utf8'));
    } catch {
      return null; // no lock file, or one being written right now (treated as free; tryAcquire is exclusive anyway)
    }
    return record && this.#isProcessAlive(record.pid) ? record : null;
  }

  /** Acquire now or throw LockBusyError. Returns a handle with `release()`. */
  acquire(purpose) {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    const record = { pid: process.pid, purpose, acquiredAt: new Date().toISOString(), token: crypto.randomUUID() };
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        fs.writeFileSync(this.#file, JSON.stringify(record), { flag: 'wx' });
        return { release: () => this.#release(record.token) };
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
        const holder = this.holder();
        if (holder) throw new LockBusyError(holder);
        fs.rmSync(this.#file, { force: true }); // stale: its process is gone
      }
    }
    throw new LockBusyError(this.holder() ?? { pid: 0, purpose: 'unknown' });
  }

  /** Runs `fn` while holding the lock; always releases. */
  async run(purpose, fn) {
    const handle = this.acquire(purpose);
    try {
      return await fn();
    } finally {
      handle.release();
    }
  }

  /** Only the owner (matching token) removes the file. */
  #release(token) {
    try {
      if (JSON.parse(fs.readFileSync(this.#file, 'utf8')).token === token) fs.rmSync(this.#file, { force: true });
    } catch {
      // already gone
    }
  }
}
