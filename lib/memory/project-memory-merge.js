// Merges per-account auto-memory folders into one shared folder without losing anything.
// Layout (Claude Code auto memory): MEMORY.md index + one markdown file per memory.
// Rules:
// - topic file missing in target  -> copy
// - identical content             -> skip
// - same name, different content  -> keep both: copy as <name>.from-<label>.md and index it
// - MEMORY.md                     -> append index lines the target does not have yet
import fs from 'node:fs';
import path from 'node:path';

const INDEX = 'MEMORY.md';

const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');

function appendIndexLines(targetIndex, lines) {
  const existing = readText(targetIndex);
  const have = new Set(existing.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  const add = lines.map((l) => l.trim()).filter((l) => l && !have.has(l));
  if (!add.length) return 0;
  const sep = existing && !existing.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(targetIndex, existing + sep + add.join('\n') + '\n');
  return add.length;
}

/**
 * @param sources [{ dir, label }] per-account memory dirs (label = safe short name, e.g. account id)
 * @param targetDir shared memory dir (created if missing)
 * @returns summary of what happened, for display
 */
export function mergeMemoryDirs(sources, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  const summary = { copied: [], skippedIdentical: [], keptBoth: [], indexLinesAdded: 0 };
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

/** Number of memory files (excluding the index) in a dir. */
export function countMemoryFiles(dir) {
  try {
    return fs.readdirSync(dir).filter((n) => n.endsWith('.md') && n !== INDEX).length;
  } catch {
    return 0;
  }
}
