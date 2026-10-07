// Switches the ONE active Claude account of this machine by moving OAuth tokens between the
// live config (~/.claude) and per-account vault dirs (~/.claude-<id>). Never copies a token:
// each account's token lives in exactly one place, because Claude rotates refresh tokens and a
// second copy refreshed elsewhere would silently log the other one out.
//
// Switch A (active) -> B:
//   1. live .credentials.json + account-scoped keys of ~/.claude.json  -> A's vault
//   2. B's vault .credentials.json + B's account-scoped keys          -> live
//   3. delete B's vault .credentials.json (B's token now lives only in ~/.claude)
// Running Claude sessions must be stopped first (they cache the token and rewrite these files).
// Pure filesystem logic with explicit paths, so it is unit-tested against a temp home.
import fs from 'node:fs';
import path from 'node:path';
import { liveConfigPaths, readJson, writeJsonAtomic, hasOauthToken } from './claude-live-config.js';

// ~/.claude.json keys that belong to the logged-in account (profile + per-account caches).
// They travel with the token; everything else (projects, trust, MCP, tips…) stays shared.
export const ACCOUNT_SCOPED_STATE_KEYS = [
  'oauthAccount', 's1mAccessCache', 'hasAvailableSubscription', 'subscriptionNoticeCount',
  'cachedExtraUsageDisabledReason', 'passesEligibilityCache', 'modelAccessCache', 'orgModelDefaultCache',
  'additionalModelOptionsCache', 'additionalModelCostsCache', 'cachedUsageUtilization',
  'metricsStatusCacheByPrincipal', 'groveConfigCache', 'clientDataCacheSlots', 'cachedArtifactRoster',
  'claudeAiMcpEverConnected', 'githubWebConnectionStatusCache', 'penguinModeOrgEnabled',
];

const vaultFiles = (vaultDir) => ({
  credentialsFile: path.join(vaultDir, '.credentials.json'),
  stateFile: path.join(vaultDir, '.claude.json'),
});

/** Copy the account-scoped keys from `from` onto `to` (absent in `from` = removed from `to`). */
function carryAccountKeys(from, to) {
  for (const key of ACCOUNT_SCOPED_STATE_KEYS) {
    if (key in from) to[key] = from[key];
    else delete to[key];
  }
  return to;
}

/** Throws a user-facing (Vietnamese) message when `target` cannot become active. */
function assertSwitchable(target, live, liveCreds, liveState, accounts) {
  const t = vaultFiles(target.vaultDir);
  if (!hasOauthToken(readJson(t.credentialsFile))) {
    throw new Error(`Account ${target.profile?.email || target.id} chưa đăng nhập (không có token trong ${target.vaultDir}). Kết nối lại trên dashboard.`);
  }
  if (!readJson(t.stateFile)?.oauthAccount?.accountUuid) {
    throw new Error(`Thiếu hồ sơ Claude trong ${t.stateFile}. Kết nối lại account này trên dashboard.`);
  }
  if (fs.existsSync(live.stateFile) && !liveState) {
    throw new Error(`${live.stateFile} không phải JSON hợp lệ, dừng để tránh mất dữ liệu.`);
  }
  if (hasOauthToken(liveCreds)) {
    const uuid = liveState?.oauthAccount?.accountUuid;
    if (!accounts.some((a) => a.profile?.accountUuid === uuid)) {
      const who = liveState?.oauthAccount?.emailAddress || 'một account không rõ';
      throw new Error(`~/.claude đang đăng nhập ${who}, account này chưa có trong dashboard. Thêm account đó vào dashboard (hoặc /logout) trước khi switch.`);
    }
  }
}

/**
 * @param target   account to activate: { id, vaultDir, profile: { accountUuid, email } }
 * @param accounts all saved accounts (same shape), used to find who owns the live token
 * @returns { changed, from, to } account ids
 */
export function switchActiveAccount({ target, accounts, live = liveConfigPaths() }) {
  const liveCreds = readJson(live.credentialsFile);
  const liveState = fs.existsSync(live.stateFile) ? readJson(live.stateFile) : {};
  const liveUuid = hasOauthToken(liveCreds) ? liveState?.oauthAccount?.accountUuid : null;
  if (liveUuid && liveUuid === target.profile?.accountUuid) return { changed: false, from: target.id, to: target.id };

  assertSwitchable(target, live, liveCreds, liveState, accounts);
  const current = liveUuid ? accounts.find((a) => a.profile?.accountUuid === liveUuid) : null;

  // Rolling backup of the shared state file before we touch it
  if (fs.existsSync(live.stateFile)) {
    fs.mkdirSync(path.join(live.dir, 'backups'), { recursive: true });
    fs.copyFileSync(live.stateFile, path.join(live.dir, 'backups', '.claude.json.before-switch'));
  }

  // 1. Park the current token + profile in its owner's vault
  if (current) {
    const v = vaultFiles(current.vaultDir);
    writeJsonAtomic(v.credentialsFile, liveCreds);
    const vaultState = readJson(v.stateFile) || {};
    vaultState.hasCompletedOnboarding = true; // lets `claude -p` (usage, Activate) run in the vault
    writeJsonAtomic(v.stateFile, carryAccountKeys(liveState, vaultState));
  }

  // 2. Bring the target's token + profile into the live config
  const t = vaultFiles(target.vaultDir);
  writeJsonAtomic(live.credentialsFile, readJson(t.credentialsFile));
  writeJsonAtomic(live.stateFile, carryAccountKeys(readJson(t.stateFile), { ...liveState }));

  // 3. The target's token now lives only in ~/.claude
  fs.rmSync(t.credentialsFile, { force: true });
  return { changed: true, from: current?.id ?? null, to: target.id };
}
