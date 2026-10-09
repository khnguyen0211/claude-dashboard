// The ONE live Claude Code config that every session on this machine uses:
// ~/.claude (dir) + ~/.claude.json (state), with CLAUDE_CONFIG_DIR unset everywhere.
// Single-active-account model: only the active account's OAuth token sits in the live dir;
// every other account's token is parked in its own vault dir (~/.claude-<id>), and
// switching moves tokens between the two (see active-account-switcher.js).
// Paths take an optional `home` so tests can run against a temp folder.
import fs from 'node:fs';
import path from 'node:path';
import { homeDir } from '../system/home-dir.js';

export function liveConfigPaths(home = homeDir()) {
  const dir = path.join(home, '.claude');
  return {
    home,
    dir,
    stateFile: path.join(home, '.claude.json'),
    credentialsFile: path.join(dir, '.credentials.json'),
    projectsDir: path.join(dir, 'projects'),
  };
}

export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Temp file + rename: a crash never leaves a half-written file. Retries cover brief Windows locks. */
export function writeJsonAtomic(file, data) {
  writeFileAtomic(file, JSON.stringify(data, null, 2));
}

/** Same as writeJsonAtomic for raw content (string or Buffer), e.g. restoring a snapshot byte for byte. */
export function writeFileAtomic(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content);
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (err) {
      if (attempt >= 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) {
        fs.rmSync(tmp, { force: true });
        throw err;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); // sync sleep 100ms
    }
  }
}

/** True when a .credentials.json object holds a Claude OAuth token. */
export const hasOauthToken = (creds) => Boolean(creds?.claudeAiOauth?.refreshToken || creds?.claudeAiOauth?.accessToken);

let identityCache = { key: null, value: null };

/**
 * Account currently logged in to the live config: `{ accountUuid, email }`, or null when
 * logged out / unknown. Cached on the mtimes of both files (read on every account lookup).
 */
export function readLiveIdentity(live = liveConfigPaths()) {
  const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
  const key = `${live.stateFile}|${mtime(live.stateFile)}|${mtime(live.credentialsFile)}`;
  if (identityCache.key === key) return identityCache.value;
  let value = null;
  if (hasOauthToken(readJson(live.credentialsFile))) {
    const p = readJson(live.stateFile)?.oauthAccount;
    if (p?.accountUuid) value = { accountUuid: p.accountUuid, email: p.emailAddress ?? null };
  }
  identityCache = { key, value };
  return value;
}
