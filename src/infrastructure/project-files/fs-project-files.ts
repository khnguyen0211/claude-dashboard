// ProjectFiles over the file system and git. Read-only. Every path is checked twice: the use case gives only
// segments the EntryFilter accepts, and here the REAL location (links, junctions resolved) must stay inside the
// project root. Which entries git ignores comes from `git check-ignore` itself (exact .gitignore semantics,
// nested .gitignore files, global excludes), never from re-implementing the rules.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ExcludedEntriesData } from '../../domain/project/entry-filter.ts';
import type { FileContent, FileEntry, ProjectFiles } from '../../application/ports/project-files.ts';

const GIT_TIMEOUT_MS = 5000;
/** A NUL byte in the first bytes = not text (the rule git and most editors use). */
const SNIFF_BYTES = 8000;

/** The list of entries never shown (data, decided by the owner 20/10/2026). */
export function loadExcludedEntries(file = new URL('./excluded-entries.json', import.meta.url)): ExcludedEntriesData {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as ExcludedEntriesData;
}

/** `root` joined with `segments`, or null when it does not exist or its real path leaves the root. */
function resolveInside(root: string, segments: readonly string[]): string | null {
  const target = path.join(root, ...segments);
  try {
    const realRoot = fs.realpathSync.native(root);
    const rel = path.relative(realRoot, fs.realpathSync.native(target));
    return rel.startsWith('..') || path.isAbsolute(rel) ? null : target;
  } catch {
    return null;
  }
}

function entry(name: string, stat: fs.Stats): FileEntry {
  const dir = stat.isDirectory();
  return { name, kind: dir ? 'dir' : 'file', size: dir ? null : stat.size, modifiedAt: stat.mtime.toISOString() };
}

export const fsProjectFiles: ProjectFiles = {
  stat(root, segments) {
    const abs = resolveInside(root, segments);
    if (!abs) return null;
    const stat = fs.statSync(abs);
    return stat.isDirectory() || stat.isFile() ? entry(segments.at(-1) ?? path.basename(root), stat) : null;
  },

  list(root, segments) {
    const abs = resolveInside(root, segments);
    if (!abs) return [];
    const out: FileEntry[] = [];
    for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
      if (!d.isDirectory() && !d.isFile()) continue; // links, junctions, devices
      try {
        out.push(entry(d.name, fs.lstatSync(path.join(abs, d.name))));
      } catch {
        // unreadable entry (permissions, deleted meanwhile): left out
      }
    }
    return out;
  },

  read(root, segments, maxBytes): FileContent {
    const abs = resolveInside(root, segments);
    if (!abs) throw new Error('outside the project'); // the use case stat()-ed it first
    if (fs.statSync(abs).size > maxBytes) return { kind: 'too-large' };
    const bytes = fs.readFileSync(abs);
    if (bytes.subarray(0, SNIFF_BYTES).includes(0)) return { kind: 'binary' };
    const text = bytes.toString('utf8');
    return { kind: 'text', text: text.charCodeAt(0) === 0xfeff ? text.slice(1) : text }; // BOM dropped
  },

  gitIgnored(root, rels) {
    return new Promise((resolve) => {
      if (!rels.length) return resolve(new Set());
      const child = spawn('git', ['check-ignore', '-z', '--stdin'], { cwd: root, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      const out: Buffer[] = [];
      const timer = setTimeout(() => child.kill(), GIT_TIMEOUT_MS);
      child.stdout.on('data', (c: Buffer) => out.push(c));
      child.on('error', () => resolve(new Set())); // git not installed
      child.on('close', (code) => {
        clearTimeout(timer);
        // 0 = some ignored, 1 = none, anything else = not a repository / error: nothing is hidden by git
        resolve(code === 0 ? new Set(Buffer.concat(out).toString('utf8').split('\0').filter(Boolean)) : new Set());
      });
      child.stdin.on('error', () => {}); // git exited early (not a repository)
      child.stdin.end(rels.join('\0'));
    });
  },
};
