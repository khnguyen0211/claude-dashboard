// Creates a secondary account's config dir and links shared customization from ~/.claude.
// `projects/` is deliberately NOT shared, so session logs (and usage) stay per-account.
// Returns a human-readable log of what was done (useful for debugging).
import fs from 'node:fs';
import path from 'node:path';
import { getPrimaryConfigDir } from './account-registry.js';

// Directories shared via junction (edits in ~/.claude apply to both accounts)
export const SHARED_DIRS = ['skills', 'hooks', 'rules', 'agents', 'commands', 'plugins', 'output-styles'];
// Files copied once (Claude Code rewrites settings.json, which would break hard links)
export const COPIED_FILES = ['settings.json', 'CLAUDE.md'];

export function setupSecondaryConfigDir(account) {
  if (account.isDefault) throw new Error('Account mặc định dùng ~/.claude, không cần setup.');

  const src = getPrimaryConfigDir();
  const dst = account.configDir;
  const log = [];

  fs.mkdirSync(dst, { recursive: true });
  log.push(`dir   ${dst}`);

  for (const name of SHARED_DIRS) {
    const from = path.join(src, name);
    const to = path.join(dst, name);
    if (!fs.existsSync(from)) continue;
    if (fs.existsSync(to)) {
      log.push(`skip  ${name}/ (đã tồn tại)`);
      continue;
    }
    fs.symlinkSync(from, to, 'junction'); // junction needs no admin rights on Windows
    log.push(`link  ${name}/ -> ${from}`);
  }

  for (const name of COPIED_FILES) {
    const from = path.join(src, name);
    const to = path.join(dst, name);
    if (!fs.existsSync(from)) continue;
    if (fs.existsSync(to)) {
      log.push(`skip  ${name} (đã tồn tại)`);
      continue;
    }
    fs.copyFileSync(from, to);
    log.push(`copy  ${name}`);
  }

  return log;
}
