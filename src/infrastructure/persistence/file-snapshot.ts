// In-memory snapshot of a few files, restorable byte for byte. Used to roll back multi-file
// changes (account switch, re-login) when a step fails. Contents stay in memory only: restoring
// puts each file back where it was, so a token is never copied to a new place.
import fs from 'node:fs';
import { writeFileAtomic } from './json-file.ts';

export interface RestoreIo {
  writeFile(file: string, content: Uint8Array): void;
  removeFile(file: string): void;
}

const defaultIo: RestoreIo = {
  writeFile: writeFileAtomic,
  removeFile: (file) => fs.rmSync(file, { force: true }),
};

export class FileSnapshot {
  readonly #entries: ReadonlyMap<string, Buffer | null>; // null = the file did not exist

  private constructor(entries: ReadonlyMap<string, Buffer | null>) {
    this.#entries = entries;
  }

  static capture(files: readonly string[]): FileSnapshot {
    return new FileSnapshot(new Map(files.map((file) => [file, fs.existsSync(file) ? fs.readFileSync(file) : null])));
  }

  /** Puts every file back as captured. Tries all files; throws once at the end if any failed. */
  restore(io: Partial<RestoreIo> = {}): void {
    const { writeFile, removeFile } = { ...defaultIo, ...io };
    const failures: string[] = [];
    for (const [file, content] of this.#entries) {
      try {
        if (content === null) removeFile(file);
        else writeFile(file, content);
      } catch (err) {
        failures.push(`${file}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (failures.length) throw new Error(`Không khôi phục được: ${failures.join('; ')}`);
  }
}
