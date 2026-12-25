// Folders of an account's config that ARE the ones of ~/.claude: a junction each (no administrator rights needed on
// Windows, unlike file links). Sharing `projects` this way is not documented by Claude Code; checked with 2.1.358 on
// 25/12/2026: two configs list, resume and append to the same conversations, and Claude Code keeps the link.
import fs from 'node:fs';
import path from 'node:path';
import { emptyFileMergeSummary, mergeTree } from '../legacy-folder-file-merge.ts';

export interface SharedFolder {
  readonly name: string;
  /** Conversation data: what the account's own folder holds is merged into ~/.claude before it is replaced. */
  readonly merge?: boolean;
}

const isLink = (p: string) => fs.lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;

function pointsTo(link: string, target: string): boolean {
  try {
    return fs.realpathSync(link).toLowerCase() === fs.realpathSync(target).toLowerCase();
  } catch {
    return false; // a link to a folder that is gone
  }
}

function holdsFiles(dir: string): boolean {
  return fs.readdirSync(dir, { withFileTypes: true }).some((e) => !e.isDirectory() || holdsFiles(path.join(dir, e.name)));
}

/** Keeps what is in the way under another name: `skills` -> `skills.before-sharing` (`-2`, `-3`… when taken). */
export function setAside(file: string): void {
  let kept = `${file}.before-sharing`;
  for (let n = 2; fs.existsSync(kept); n++) kept = `${file}.before-sharing-${n}`;
  fs.renameSync(file, kept);
}

/** `<vaultDir>/<name>` becomes a link to `<liveDir>/<name>`; already one = nothing happens. */
export function shareFolder(vaultDir: string, liveDir: string, { name, merge = false }: SharedFolder, label: string): void {
  const own = path.join(vaultDir, name);
  const shared = path.join(liveDir, name);
  fs.mkdirSync(shared, { recursive: true });
  if (isLink(own)) {
    if (pointsTo(own, shared)) return;
    fs.unlinkSync(own); // removes the link only, never what it points to
  } else if (fs.existsSync(own)) {
    if (merge) mergeTree(own, shared, label, emptyFileMergeSummary());
    if (holdsFiles(own)) setAside(own);
    else fs.rmSync(own, { recursive: true });
  }
  fs.symlinkSync(shared, own, 'junction');
}
