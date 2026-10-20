// Which entries of a project folder are never shown, never read, never sent by the API (owner's decision 20/10):
// sensitive files (may hold passwords, tokens, keys) and noise (version control, installed packages, build
// output, IDE / OS files). The lists are DATA (src/infrastructure/project-files/excluded-entries.json); this is
// the rule applied to them. Matching is by NAME only (never by scanning content), case-insensitive, `*` = any
// characters. An entry excluded anywhere in a path hides everything below it.

export interface ExcludedEntriesData {
  /** May hold secrets: never listed, never read. */
  readonly sensitive: readonly string[];
  /** Folders / files nobody needs to browse (and that make the tree slow). */
  readonly noise: readonly string[];
  /** Names matching a pattern above that are safe to show (templates such as `.env.example`). */
  readonly allowed: readonly string[];
}

const toRegExp = (pattern: string): RegExp => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i');

/** A relative path inside a project: forward or back slashes, no drive, no `.` / `..`, no empty segment. */
export function pathSegments(rel: string): string[] | null {
  if (rel === '') return [];
  if (/^[\\/]/.test(rel) || rel.includes(':') || rel.includes('\0')) return null;
  const segments = rel.split(/[\\/]/);
  return segments.every((s) => s !== '' && s !== '.' && s !== '..') ? segments : null;
}

export class EntryFilter {
  readonly #hidden: readonly RegExp[];
  readonly #allowed: readonly RegExp[];

  constructor(data: ExcludedEntriesData) {
    this.#hidden = [...data.sensitive, ...data.noise].map(toRegExp);
    this.#allowed = data.allowed.map(toRegExp);
  }

  /** True when an entry with this name is never shown. */
  excludes(name: string): boolean {
    return !this.#allowed.some((r) => r.test(name)) && this.#hidden.some((r) => r.test(name));
  }

  /** The segments of `rel` when it is a well-formed path none of whose parts is excluded; null otherwise. */
  visiblePath(rel: string): string[] | null {
    const segments = pathSegments(rel);
    return segments && !segments.some((s) => this.excludes(s)) ? segments : null;
  }
}
