// Path helpers for project-shared memory.
// - Project root: the enclosing git repository root, otherwise the folder itself.
// - Claude Code's per-project folder (<config>/projects/<slug>/): src/infrastructure/claude-code/claude-project-dirs.ts
import fs from 'node:fs';
import path from 'node:path';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { projectDirsFor } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';

/** Case/separator-insensitive key for comparing Windows paths. */
export const pathKey = (p) => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** Git root containing `dir`, or `dir` itself when not inside a repository. */
export function findProjectRoot(dir) {
  let cur = path.resolve(dir);
  for (;;) {
    if (fs.existsSync(path.join(cur, '.git'))) return { root: cur, isGitRepo: true };
    const parent = path.dirname(cur);
    if (parent === cur) return { root: path.resolve(dir), isGitRepo: false };
    cur = parent;
  }
}

/** Rejects folders where a project-local memory makes no sense (home, drive roots). */
export function assertUsableProjectDir(dir) {
  if (!dir || !path.isAbsolute(dir)) throw new DomainError('PROJECT_PATH_NOT_ABSOLUTE');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new DomainError('PROJECT_DIR_NOT_FOUND', { dir });
  const resolved = path.resolve(dir);
  if (path.dirname(resolved) === resolved) throw new DomainError('PROJECT_DIR_IS_DRIVE_ROOT');
  if (pathKey(resolved) === pathKey(homeDir())) throw new DomainError('PROJECT_DIR_IS_HOME');
}

/** Folder of `<configDir>/projects/` that belongs to `root`, or null. */
export function accountProjectDir(configDir, root) {
  return projectDirsFor(path.join(configDir, 'projects'), root)[0] ?? null;
}
