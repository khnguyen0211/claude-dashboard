// What an atomic write (json-file.ts) leaves behind when its process is killed between "written" and "in place":
// <file>.<pid>.tmp. Next to a token file it is a second copy of a token (rule 1: a token is in one place), so the start of the
// server and of the CLI removes them. One whose process still runs may be about to be put in place: left alone, unless it is old
// (pids are used again).
import fs from 'node:fs';
import path from 'node:path';
import { isProcessAlive } from '../os/process-alive.ts';

const BEING_WRITTEN_MS = 10 * 60_000;

export interface HalfWrittenOptions {
  readonly isAlive?: (pid: number) => boolean;
  readonly now?: () => number;
}

/** Of the files `names` in `dir` (all of them when left out). Returns what was removed; never throws: it is tidying up. */
export function removeHalfWritten(
  dir: string,
  names: readonly string[] | null = null,
  { isAlive = isProcessAlive, now = Date.now }: HalfWrittenOptions = {},
): string[] {
  let found: string[];
  try {
    found = fs.readdirSync(dir);
  } catch {
    return []; // no such folder: nothing was written there
  }
  return found.filter((name) => {
    const parts = /^(.+)\.(\d+)\.tmp$/.exec(name);
    if (!parts || (names && !names.includes(parts[1] as string))) return false;
    const file = path.join(dir, name);
    try {
      if (isAlive(Number(parts[2])) && now() - fs.statSync(file).mtimeMs < BEING_WRITTEN_MS) return false;
      fs.rmSync(file, { force: true });
      return true;
    } catch {
      return false; // held by a program: the next start tries again
    }
  });
}
