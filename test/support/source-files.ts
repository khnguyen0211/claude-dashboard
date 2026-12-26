// The project's own source files, for the tests that check rules on the text of the code (test/unit/project/).
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');

export interface SourceFile {
  /** From the project's root, forward slashes. */
  readonly path: string;
  readonly text: string;
}

const SKIP = new Set(['node_modules', 'dist', 'fixtures', 'snapshots', '.git', 'test-output']);

function walk(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => !SKIP.has(e.name))
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/** Files under `folders` whose name ends with one of `extensions`. */
export const sourceFiles = (folders: readonly string[], extensions: readonly string[]): SourceFile[] =>
  folders
    .flatMap((folder) => walk(path.join(ROOT, folder)))
    .filter((f) => extensions.some((x) => f.endsWith(x)))
    .map((f) => ({ path: path.relative(ROOT, f).replace(/\\/g, '/'), text: fs.readFileSync(f, 'utf8') }));

export const exists = (rel: string): boolean => fs.existsSync(path.join(ROOT, rel));

/** The owner's working notes: only on the owner's machine, never in git (decision 102). */
export const NOTES = ['plans', 'mockups', 'handoffs', 'learning'];

/** The files of every plan (docs/feature-workflow.md), named in the docs without their folder. */
const PLAN_FILES = ['requirements.md', 'design.md', 'tasks.md'];

/** A path in notes this copy of the project does not have: nobody can say whether it exists. */
export const inAbsentNotes = (rel: string): boolean => {
  const top = PLAN_FILES.includes(rel) ? 'plans' : (rel.split('/')[0] ?? '');
  return NOTES.includes(top) && !exists(top);
};
