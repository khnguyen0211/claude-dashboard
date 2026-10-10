// OperationJournal as one JSON file per operation in <data>/operations/<id>.json, written atomically.
// Records hold fingerprints and paths only (no token). Unreadable entries are skipped, not fatal.
import fs from 'node:fs';
import path from 'node:path';
import type { OperationJournal, OperationRecord } from '../../application/ports/operation-journal.ts';
import { readJsonOrNull, writeJsonAtomic } from './json-file.ts';

const SAFE_ID = /^[A-Za-z0-9-]{1,64}$/;

export class JsonOperationJournal implements OperationJournal {
  readonly #dir: string;

  constructor(dir: string) {
    this.#dir = dir;
  }

  begin<R extends OperationRecord>(record: Omit<R, 'steps'>): void {
    writeJsonAtomic(this.#file(record.id), { ...record, steps: [] });
  }

  step(id: string, step: string): void {
    const record = this.#read(id);
    if (record) writeJsonAtomic(this.#file(id), { ...record, steps: [...record.steps, step] });
  }

  complete(id: string): void {
    fs.rmSync(this.#file(id), { force: true });
  }

  pending(): OperationRecord[] {
    let names: string[];
    try {
      names = fs.readdirSync(this.#dir).filter((n) => n.endsWith('.json'));
    } catch {
      return [];
    }
    return names
      .map((n) => this.#read(n.slice(0, -'.json'.length)))
      .filter((r): r is OperationRecord => r !== null)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  #read(id: string): OperationRecord | null {
    if (!SAFE_ID.test(id)) return null;
    const record = readJsonOrNull(this.#file(id)) as OperationRecord | null;
    return typeof record?.type === 'string' && typeof record.startedAt === 'string' && Array.isArray(record.steps) ? record : null;
  }

  #file(id: string): string {
    if (!SAFE_ID.test(id)) throw new Error(`invalid operation id: ${id}`);
    return path.join(this.#dir, `${id}.json`);
  }
}
