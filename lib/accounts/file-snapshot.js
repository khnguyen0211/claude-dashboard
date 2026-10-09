// In-memory snapshot of a few files, restorable byte for byte. Used to roll back multi-file
// changes (account switch, re-login) when a step fails. Contents stay in memory only: restoring
// puts each file back where it was, so a token is never copied to a new place.
import fs from 'node:fs';
import { writeFileAtomic } from '../../src/infrastructure/persistence/json-file.ts';

export class FileSnapshot {
  #entries; // Map<path, Buffer | null> (null = the file did not exist)

  constructor(entries) {
    this.#entries = entries;
  }

  static capture(files) {
    const entries = new Map();
    for (const file of files) entries.set(file, fs.existsSync(file) ? fs.readFileSync(file) : null);
    return new FileSnapshot(entries);
  }

  /** Puts every file back as captured. Tries all files; throws once at the end if any failed. */
  restore({ writeFile = writeFileAtomic, removeFile = (f) => fs.rmSync(f, { force: true }) } = {}) {
    const failures = [];
    for (const [file, content] of this.#entries) {
      try {
        if (content === null) removeFile(file);
        else writeFile(file, content);
      } catch (err) {
        failures.push(`${file}: ${err.message}`);
      }
    }
    if (failures.length) throw new Error(`Không khôi phục được: ${failures.join('; ')}`);
  }
}
