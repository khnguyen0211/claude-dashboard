// The one place that reads and writes JSON / whole files on disk.
// Writes are atomic (temp file, flushed to the disk, then renamed): a crash or power loss never leaves a half-written
// passkeys.json, token file or ~/.claude.json. Without the flush Windows may keep the new name and lose the content. Renames retry briefly because Windows (and
// OneDrive, antivirus) can hold a file for a moment.
import fs from 'node:fs';
import path from 'node:path';

const RENAME_RETRIES = 10;
const RENAME_RETRY_MS = 100;
const TRANSIENT_LOCK_CODES: ReadonlySet<string> = new Set(['EPERM', 'EBUSY', 'EACCES']);

/** A JSON file exists but cannot be parsed. Callers decide what that means (usually: stop, never overwrite). */
export class InvalidJsonFileError extends Error {
  readonly file: string;

  constructor(file: string, cause: unknown) {
    super(`Invalid JSON in ${file}`, { cause });
    this.name = 'InvalidJsonFileError';
    this.file = file;
  }
}

/** Parsed content, or null when the file is missing or not valid JSON (for best-effort reads). */
export function readJsonOrNull(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Parsed content, or undefined when the file is missing. Throws InvalidJsonFileError when unparsable. */
export function readJsonIfExists(file: string): unknown {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new InvalidJsonFileError(file, err);
  }
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Writes and waits until the content is on the disk, not only in the system's memory. */
function writeFlushed(file: string, content: string | Uint8Array): void {
  const fd = fs.openSync(file, 'w');
  try {
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

/** Atomic write of raw content (string or Buffer, e.g. restoring a snapshot byte for byte). */
export function writeFileAtomic(file: string, content: string | Uint8Array): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFlushed(tmp, content);
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? '';
      if (attempt >= RENAME_RETRIES || !TRANSIENT_LOCK_CODES.has(code)) {
        fs.rmSync(tmp, { force: true });
        throw err;
      }
      sleepSync(RENAME_RETRY_MS);
    }
  }
}

export interface WriteJsonOptions {
  /** Files the dashboard owns end with a newline; Claude Code's own files keep their format (false). */
  readonly trailingNewline?: boolean;
}

/** Atomic write of pretty-printed JSON. */
export function writeJsonAtomic(file: string, data: unknown, { trailingNewline = true }: WriteJsonOptions = {}): void {
  writeFileAtomic(file, JSON.stringify(data, null, 2) + (trailingNewline ? '\n' : ''));
}

/** Modification time in ms, 0 when the file is missing (cheap change detection for caches). */
export function fileMtimeMs(file: string): number {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return 0;
  }
}
