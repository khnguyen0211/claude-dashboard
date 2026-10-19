// Git root and current branch of a folder, read from files (no `git` process: fast, no PATH dependency).
//   <root>/.git/HEAD = "ref: refs/heads/<branch>" (or a commit hash when detached)
//   worktree / submodule: <root>/.git is a file "gitdir: <path>" pointing at the real git dir
import fs from 'node:fs';
import path from 'node:path';

export interface GitHead {
  readonly root: string | null;
  readonly branch: string | null;
}

function readHead(gitPath: string): string | null {
  try {
    const stat = fs.statSync(gitPath);
    let gitDir = gitPath;
    if (stat.isFile()) {
      const pointer = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(gitPath, 'utf8'));
      if (!pointer) return null;
      gitDir = path.resolve(path.dirname(gitPath), (pointer[1] as string).trim());
    }
    return fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  } catch {
    return null;
  }
}

export function readGitHead(folder: string): GitHead {
  for (let dir = path.resolve(folder); ; dir = path.dirname(dir)) {
    const gitPath = path.join(dir, '.git');
    if (fs.existsSync(gitPath)) {
      const head = readHead(gitPath);
      const ref = head ? /^ref:\s*refs\/heads\/(.+)$/.exec(head) : null;
      return { root: dir, branch: ref ? (ref[1] as string) : null };
    }
    if (path.dirname(dir) === dir) return { root: null, branch: null };
  }
}
