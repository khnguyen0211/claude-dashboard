// Claude Code's per-project folders: <config>/projects/<slug>/, where slug = the absolute folder
// path with every non-alphanumeric character replaced by "-" (C:\a\b -> C--a-b). Very long slugs
// are truncated by Claude Code and get a hash suffix, so they are matched by prefix. Matching is
// case-insensitive (Windows paths). Transcripts: <slug>/<sessionId>.jsonl.
// Nothing here picks "the latest" conversation (decision 53): the owner chooses one, or Claude Code's /resume does.
import fs from 'node:fs';
import path from 'node:path';

const MAX_SLUG = 200;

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
