// Merges Claude Code auto-memory folders (MEMORY.md index + one Markdown file per memory) into one
// folder without losing anything:
//   - topic file missing in the target   -> copy
//   - identical content                  -> skip
//   - same name, different content       -> keep both: <name>.from-<label>.md, indexed
//   - MEMORY.md                          -> append the index lines the target does not have yet
import fs from 'node:fs';
import path from 'node:path';

const INDEX = 'MEMORY.md';

export interface MemorySource {
  readonly dir: string;
  /** Short safe name (account id) used in kept-both file names. */
  readonly label: string;
}

export interface MemoryMergeSummary {
  readonly copied: string[];
  readonly skippedIdentical: string[];
  readonly keptBoth: string[];
  indexLinesAdded: number;
}

const readText = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

function appendIndexLines(targetIndex: string, lines: readonly string[]): number {
  const existing = readText(targetIndex);
  const have = new Set(
    existing
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  );
  const add = lines.map((l) => l.trim()).filter((l) => l && !have.has(l));
  if (!add.length) return 0;
  const sep = existing && !existing.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(targetIndex, `${existing}${sep}${add.join('\n')}\n`);
  return add.length;
}

/** Merges `sources` into `targetDir` (created if missing). */
export function mergeMemoryDirs(sources: readonly MemorySource[], targetDir: string): MemoryMergeSummary {
  fs.mkdirSync(targetDir, { recursive: true });
  const summary: MemoryMergeSummary = { copied: [], skippedIdentical: [], keptBoth: [], indexLinesAdded: 0 };
  const targetIndex = path.join(targetDir, INDEX);

  for (const { dir, label } of sources) {
    if (!dir || !fs.existsSync(dir) || path.resolve(dir) === path.resolve(targetDir)) continue;
    const indexLines = readText(path.join(dir, INDEX)).split(/\r?\n/);
    for (const name of fs.readdirSync(dir)) {
      const src = path.join(dir, name);
      if (name === INDEX || !name.endsWith('.md') || !fs.statSync(src).isFile()) continue;
      const dest = path.join(targetDir, name);
      if (!fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
        summary.copied.push(name);
      } else if (readText(dest) === readText(src)) {
        summary.skippedIdentical.push(name);
      } else {
        const alt = name.replace(/\.md$/, `.from-${label}.md`);
        fs.copyFileSync(src, path.join(targetDir, alt));
        indexLines.push(`- [${alt}](${alt}) — conflicting version of ${name} from account ${label}; merge manually`);
        summary.keptBoth.push(alt);
      }
    }
    summary.indexLinesAdded += appendIndexLines(targetIndex, indexLines);
  }
  return summary;
}

/** Number of memory files (the index excluded) in a folder. */
export function countMemoryFiles(dir: string): number {
  try {
    return fs.readdirSync(dir).filter((n) => n.endsWith('.md') && n !== INDEX).length;
  } catch {
    return 0;
  }
}
