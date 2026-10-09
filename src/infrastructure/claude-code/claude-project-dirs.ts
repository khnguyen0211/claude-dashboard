// Claude Code's per-project folders: <config>/projects/<slug>/, where slug = the absolute folder
// path with every non-alphanumeric character replaced by "-" (C:\a\b -> C--a-b). Very long slugs
// are truncated by Claude Code and get a hash suffix, so they are matched by prefix. Matching is
// case-insensitive (Windows paths). Transcripts: <slug>/<sessionId>.jsonl.
import fs from 'node:fs';
import path from 'node:path';

const MAX_SLUG = 200;
const ASSISTANT_REPLY = '"type":"assistant"';
const READ_CHUNK = 256 * 1024;

export function projectSlug(folder: string): string {
  return path.resolve(folder).replace(/[^a-zA-Z0-9]/g, '-');
}

/** <projectsDir>/<slug> folders of `folder` (case-insensitive; prefix match for truncated slugs). */
export function projectDirsFor(projectsDir: string, folder: string): string[] {
  const slug = projectSlug(folder).toLowerCase();
  let names: string[];
  try {
    names = fs
      .readdirSync(projectsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    return [];
  }
  const matches = (name: string) => {
    const lower = name.toLowerCase();
    return slug.length > MAX_SLUG ? lower.startsWith(`${slug.slice(0, MAX_SLUG)}-`) : lower === slug;
  };
  return names.filter(matches).map((name) => path.join(projectsDir, name));
}

/** True when the transcript holds an assistant message (read in chunks, stops at the first hit). */
export function hasAssistantReply(file: string): boolean {
  const buf = Buffer.alloc(READ_CHUNK);
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, 'r');
    let tail = '';
    for (;;) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);
      if (n <= 0) return false;
      const text = tail + buf.toString('utf8', 0, n);
      if (text.includes(ASSISTANT_REPLY)) return true;
      tail = text.slice(-ASSISTANT_REPLY.length);
    }
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/**
 * The conversation `claude-switch` / "Tiếp tục session" resumes: the most recently written transcript
 * of the folder that contains at least one assistant reply. Opening `claude` just to run /status,
 * /usage, /model… also creates a newer .jsonl, but with no reply in it; resuming that one opens an
 * empty session instead of the real work (bug seen on 06/10/2026). Null when there is none.
 */
export function pickLatestConversation(projectsDir: string, folder: string): string | null {
  const files = projectDirsFor(projectsDir, folder).flatMap((dir) =>
    fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.jsonl') && !name.startsWith('agent-')) // agent-*.jsonl = old subagent logs
      .map((name) => {
        const full = path.join(dir, name);
        return { id: name.slice(0, -'.jsonl'.length), full, mtime: fs.statSync(full).mtimeMs };
      }),
  );
  files.sort((a, b) => b.mtime - a.mtime);
  return files.find((f) => hasAssistantReply(f.full))?.id ?? null;
}
