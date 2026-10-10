// File-level part of the one-time legacy account merge (legacy-config-merge.ts): copies an old
// account folder's trees into the live ~/.claude without losing anything.
//   *.jsonl transcripts: same name -> keep the longer one if one is a prefix of the other,
//                        otherwise keep ours and park theirs as *.from-<label>
//   projects/<slug>/memory: mergeMemoryDirs (keeps both on conflict)
//   other files: copy missing, park differing ones
//   history.jsonl: union of lines, sorted by timestamp
import fs from 'node:fs';
import path from 'node:path';
import { mergeMemoryDirs, type MemoryMergeSummary } from './claude-memory-merge.ts';

export interface FileMergeSummary {
  copied: number;
  identical: number;
  replacedWithLonger: number;
  parked: string[];
  memory: MemoryMergeSummary[];
}

export const emptyFileMergeSummary = (): FileMergeSummary => ({ copied: 0, identical: 0, replacedWithLonger: 0, parked: [], memory: [] });

function copyKeepingTime(src: string, dst: string): void {
  fs.copyFileSync(src, dst);
  const { atime, mtime } = fs.statSync(src);
  fs.utimesSync(dst, atime, mtime); // conversation pickers sort by mtime
}

function mergeFile(src: string, dst: string, label: string, summary: FileMergeSummary): void {
  if (!fs.existsSync(dst)) {
    copyKeepingTime(src, dst);
    summary.copied++;
    return;
  }
  const a = fs.readFileSync(src);
  const b = fs.readFileSync(dst);
  if (a.equals(b)) {
    summary.identical++;
    return;
  }
  if (src.endsWith('.jsonl')) {
    if (a.length > b.length && a.subarray(0, b.length).equals(b)) {
      copyKeepingTime(src, dst); // ours is older: take theirs
      summary.replacedWithLonger++;
      return;
    }
    if (b.length > a.length && b.subarray(0, a.length).equals(a)) {
      summary.identical++;
      return;
    }
  }
  copyKeepingTime(src, `${dst}.from-${label}`); // diverged: keep both, Claude ignores the parked one
  summary.parked.push(path.relative(path.dirname(path.dirname(dst)), dst));
}

export function mergeTree(srcDir: string, dstDir: string, label: string, summary: FileMergeSummary): void {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isSymbolicLink()) continue; // junction into ~/.claude itself
    if (entry.isDirectory()) {
      if (entry.name === 'memory' && path.basename(path.dirname(srcDir)) === 'projects')
        summary.memory.push(mergeMemoryDirs([{ dir: src, label }], dst));
      else mergeTree(src, dst, label, summary);
    } else if (entry.isFile()) {
      mergeFile(src, dst, label, summary);
    }
  }
}

/** Prompt history (↑ in the prompt): union of both files, ordered by timestamp. */
export function mergeHistory(srcFile: string, dstFile: string): number {
  if (!fs.existsSync(srcFile)) return 0;
  const lines = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean) : []);
  const have = lines(dstFile);
  const known = new Set(have);
  const added = lines(srcFile).filter((l) => !known.has(l));
  if (!added.length) return 0;
  const ts = (l: string): number => {
    try {
      return Number(JSON.parse(l).timestamp) || 0;
    } catch {
      return 0;
    }
  };
  const all = [...have, ...added].map((l, i) => ({ l, i, t: ts(l) })).sort((x, y) => x.t - y.t || x.i - y.i);
  fs.writeFileSync(dstFile, `${all.map((x) => x.l).join('\n')}\n`);
  return added.length;
}
