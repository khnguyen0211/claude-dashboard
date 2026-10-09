// The ONE live Claude Code config that every session on this machine uses:
// ~/.claude (dir) + ~/.claude.json (state), with CLAUDE_CONFIG_DIR unset everywhere.
// Single-active-account model: only the active account's OAuth token sits in the live dir;
// every other account's token is parked in its own vault dir (~/.claude-<id>), and
// switching moves tokens between the two (see active-account-switcher.js).
// Paths take an optional `home` so tests can run against a temp folder.
import path from 'node:path';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';
import { readJsonOrNull, fileMtimeMs } from '../../src/infrastructure/persistence/json-file.ts';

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

/** True when a .credentials.json object holds a Claude OAuth token. */
export const hasOauthToken = (creds) => Boolean(creds?.claudeAiOauth?.refreshToken || creds?.claudeAiOauth?.accessToken);

let identityCache = { key: null, value: null };

/**
 * Account currently logged in to the live config: `{ accountUuid, email }`, or null when
 * logged out / unknown. Cached on the mtimes of both files (read on every account lookup).
 */
export function readLiveIdentity(live = liveConfigPaths()) {
  const key = `${live.stateFile}|${fileMtimeMs(live.stateFile)}|${fileMtimeMs(live.credentialsFile)}`;
  if (identityCache.key === key) return identityCache.value;
  let value = null;
  if (hasOauthToken(readJsonOrNull(live.credentialsFile))) {
    const p = readJsonOrNull(live.stateFile)?.oauthAccount;
    if (p?.accountUuid) value = { accountUuid: p.accountUuid, email: p.emailAddress ?? null };
  }
  identityCache = { key, value };
  return value;
}
