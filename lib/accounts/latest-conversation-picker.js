// Picks the conversation `claude-switch` resumes: the most recently written transcript of the
// working folder that contains at least one assistant reply. Opening `claude` just to run
// /status, /usage, /model… also creates a newer .jsonl, but with no reply in it — resuming that
// one opens an empty session instead of the real work (bug seen on 06/10/2026).
// Transcripts: <configDir>/projects/<slug>/<sessionId>.jsonl, slug = cwd with every
// non-alphanumeric char replaced by "-" (Claude Code truncates very long slugs and appends a hash,
// so long slugs are matched by prefix).
import fs from 'node:fs';
import path from 'node:path';

const MAX_SLUG = 200;

export function projectSlug(cwd) {
  return path.resolve(cwd).replace(/[^a-zA-Z0-9]/g, '-');
}

/** <projectsDir>/<slug> folders of `cwd` (case-insensitive; prefix match for truncated slugs). */
export function projectDirsFor(projectsDir, cwd) {
  const slug = projectSlug(cwd).toLowerCase();
  let names = [];
  try {
    names = fs.readdirSync(projectsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  const match = (n) => {
    const lower = n.toLowerCase();
    return slug.length > MAX_SLUG ? lower.startsWith(`${slug.slice(0, MAX_SLUG)}-`) : lower === slug;
  };
  return names.filter(match).map((n) => path.join(projectsDir, n));
}

/** True when the transcript holds an assistant message (read in chunks, stops at the first hit). */
export function hasAssistantReply(file) {
  const needle = '"type":"assistant"';
  const buf = Buffer.alloc(256 * 1024);
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    let tail = '';
    for (;;) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);
      if (n <= 0) return false;
      const text = tail + buf.toString('utf8', 0, n);
      if (text.includes(needle)) return true;
      tail = text.slice(-needle.length);
    }
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** Session id to resume for `cwd`, or null when the folder has no real conversation yet. */
export function pickLatestConversation(projectsDir, cwd) {
  const files = projectDirsFor(projectsDir, cwd).flatMap((dir) => fs.readdirSync(dir)
    .filter((n) => n.endsWith('.jsonl') && !n.startsWith('agent-')) // agent-*.jsonl = old subagent logs
    .map((n) => {
      const full = path.join(dir, n);
      return { id: n.slice(0, -'.jsonl'.length), full, mtime: fs.statSync(full).mtimeMs };
    }));
  files.sort((a, b) => b.mtime - a.mtime);
  return files.find((f) => hasAssistantReply(f.full))?.id ?? null;
}
