// ProjectRegistry in <data>/shared-memory-projects.json (a list of project roots). Best effort on
// read: losing it only hides projects Claude Code never opened from the suggestions.
import type { ProjectRegistry } from '../../application/ports/project-memory.ts';
import { pathKey } from '../system/path-key.ts';
import { readJsonOrNull, writeJsonAtomic } from './json-file.ts';

export class JsonProjectRegistry implements ProjectRegistry {
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
  }

  list(): string[] {
    const roots = readJsonOrNull(this.#file);
    return Array.isArray(roots) ? roots.filter((r): r is string => typeof r === 'string') : [];
  }

  add(root: string): void {
    this.#write([...this.list(), root]);
  }

  remove(root: string): void {
    this.#write(this.list().filter((r) => pathKey(r) !== pathKey(root)));
  }

  #write(roots: string[]): void {
    writeJsonAtomic(this.#file, [...new Set(roots)]);
  }
}
