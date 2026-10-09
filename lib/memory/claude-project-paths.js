// Path helpers that mirror how Claude Code identifies a project.
// - Project root: the enclosing git repository root, otherwise the folder itself.
// - Per-account storage: <configDir>/projects/<slug>/ where slug = root with every
//   non-alphanumeric character replaced by "-" (e.g. C:\a\b -> C--a-b).
import fs from 'node:fs';
import path from 'node:path';
import { homeDir } from '../system/home-dir.js';

/** Case/separator-insensitive key for comparing Windows paths. */
export const pathKey = (p) => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export function claudeProjectSlug(root) {
  return path.resolve(root).replace(/[^a-zA-Z0-9]/g, '-');
}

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
  if (!dir || !path.isAbsolute(dir)) throw new Error('Cần đường dẫn tuyệt đối tới thư mục dự án.');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`Thư mục không tồn tại: ${dir}`);
  const resolved = path.resolve(dir);
  if (path.dirname(resolved) === resolved) throw new Error('Không dùng gốc ổ đĩa làm dự án.');
  if (pathKey(resolved) === pathKey(homeDir())) throw new Error('Không dùng thư mục home làm dự án.');
}

/** Folder of `<configDir>/projects/` that belongs to `root` (slug match is case-insensitive). */
export function accountProjectDir(configDir, root) {
  const projectsDir = path.join(configDir, 'projects');
  const slug = claudeProjectSlug(root).toLowerCase();
  let names = [];
  try {
    names = fs.readdirSync(projectsDir);
  } catch {
    return null;
  }
  const match = names.find((n) => n.toLowerCase() === slug);
  return match ? path.join(projectsDir, match) : null;
}
