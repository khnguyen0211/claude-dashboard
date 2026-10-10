// Audit log of sensitive operations (switch, remove, logout, project memory…): one JSON line per
// event in <data>/audit.jsonl, newest last. Facts only (ids, counts), never a token. Best effort:
// failing to write the log never fails the operation it records.
import fs from 'node:fs';
import path from 'node:path';
import type { DomainEvent } from '../../application/ports/event-bus.ts';

export class JsonlAuditLog {
  readonly #file: string;
  readonly #now: () => Date;

  constructor(file: string, now: () => Date = () => new Date()) {
    this.#file = file;
    this.#now = now;
  }

  record(event: DomainEvent): void {
    try {
      fs.mkdirSync(path.dirname(this.#file), { recursive: true });
      fs.appendFileSync(this.#file, `${JSON.stringify({ at: this.#now().toISOString(), pid: process.pid, ...event })}\n`);
    } catch (err) {
      console.warn(`[audit] could not record ${event.type}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
