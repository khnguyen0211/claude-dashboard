// Switches the ONE active Claude account of this machine by moving OAuth tokens between the
// live config (~/.claude) and per-account vault dirs (~/.claude-<id>). Never copies a token:
// each account's token lives in exactly one place, because Claude rotates refresh tokens and a
// second copy refreshed elsewhere would silently log the other one out.
//
// Switch A (active) -> B:
//   1. live .credentials.json + account-scoped keys of ~/.claude.json  -> A's vault
//   2. B's vault .credentials.json + B's account-scoped keys          -> live
//   3. delete B's vault .credentials.json (B's token now lives only in ~/.claude)
//   4. verify: live is logged in as B, A's token is in A's vault
// All-or-nothing: the touched files are snapshotted first; any failure (write error, failed
// verification) restores every one of them byte for byte.
// Running Claude Code sessions must be stopped first (they cache the token and rewrite these files).
// Pure filesystem logic with explicit paths and injectable writers, so it is unit-tested against a temp home.
import fs from 'node:fs';
import path from 'node:path';
import { liveConfigPaths, readJson, writeJsonAtomic, hasOauthToken } from './claude-live-config.js';
import { FileSnapshot } from './file-snapshot.js';

// ~/.claude.json keys that belong to the logged-in account (profile + per-account caches).
// They travel with the token; everything else (projects, trust, MCP, tips…) stays shared.
export const ACCOUNT_SCOPED_STATE_KEYS = [
  'oauthAccount', 's1mAccessCache', 'hasAvailableSubscription', 'subscriptionNoticeCount',
  'cachedExtraUsageDisabledReason', 'passesEligibilityCache', 'modelAccessCache', 'orgModelDefaultCache',
  'additionalModelOptionsCache', 'additionalModelCostsCache', 'cachedUsageUtilization',
  'metricsStatusCacheByPrincipal', 'groveConfigCache', 'clientDataCacheSlots', 'cachedArtifactRoster',
  'claudeAiMcpEverConnected', 'githubWebConnectionStatusCache', 'penguinModeOrgEnabled',
];

const defaultIo = {
  writeJson: writeJsonAtomic,
  removeFile: (file) => fs.rmSync(file, { force: true }),
};

const vaultFiles = (vaultDir) => ({
  credentialsFile: path.join(vaultDir, '.credentials.json'),
  stateFile: path.join(vaultDir, '.claude.json'),
});

const emailOf = (account) => account.profile?.email || account.id;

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
    throw new Error(`Account ${emailOf(target)} chưa đăng nhập (không có token trong ${target.vaultDir}). Kết nối lại trên dashboard.`);
  }
  const vaultUuid = readJson(t.stateFile)?.oauthAccount?.accountUuid;
  if (!vaultUuid) throw new Error(`Thiếu hồ sơ Claude trong ${t.stateFile}. Kết nối lại account này trên dashboard.`);
  if (vaultUuid !== target.profile?.accountUuid) {
    throw new Error(`Kho ${target.vaultDir} đang giữ token của một account khác, không phải ${emailOf(target)}. Kết nối lại đúng account trên dashboard.`);
  }
  if (fs.existsSync(live.stateFile) && !liveState) {
    throw new Error(`${live.stateFile} không phải JSON hợp lệ, dừng để tránh mất dữ liệu.`);
  }
  if (hasOauthToken(liveCreds)) {
    const uuid = liveState?.oauthAccount?.accountUuid;
    if (!uuid || !accounts.some((a) => a.profile?.accountUuid === uuid)) {
      const who = liveState?.oauthAccount?.emailAddress || 'một account không rõ';
      throw new Error(`~/.claude đang đăng nhập ${who}, account này chưa có trong dashboard. Thêm account đó vào dashboard (hoặc /logout) trước khi switch.`);
    }
  }
}

/** Throws when the files on disk do not show a completed switch to `target`. */
function verifySwitched(live, target, current) {
  const liveUuid = readJson(live.stateFile)?.oauthAccount?.accountUuid;
  if (!hasOauthToken(readJson(live.credentialsFile)) || liveUuid !== target.profile.accountUuid) {
    throw new Error('~/.claude không ở trạng thái đăng nhập account đích sau khi ghi');
  }
  if (fs.existsSync(vaultFiles(target.vaultDir).credentialsFile)) throw new Error('token của account đích vẫn còn trong kho');
  if (current && !hasOauthToken(readJson(vaultFiles(current.vaultDir).credentialsFile))) {
    throw new Error(`token của ${emailOf(current)} không có trong kho của nó`);
  }
}

/**
 * @param target   account to activate: { id, vaultDir, profile: { accountUuid, email } }
 * @param accounts all saved accounts (same shape), used to find who owns the live token
 * @param io       { writeJson, removeFile } — injectable for failure tests
 * @returns { changed, from, to } account ids
 */
export function switchActiveAccount({ target, accounts, live = liveConfigPaths(), io = defaultIo }) {
  const liveCreds = readJson(live.credentialsFile);
  const liveState = fs.existsSync(live.stateFile) ? readJson(live.stateFile) : {};
  const liveUuid = hasOauthToken(liveCreds) ? liveState?.oauthAccount?.accountUuid : null;
  if (liveUuid && liveUuid === target.profile?.accountUuid) return { changed: false, from: target.id, to: target.id };

  assertSwitchable(target, live, liveCreds, liveState, accounts);
  const current = liveUuid ? accounts.find((a) => a.profile?.accountUuid === liveUuid) : null;
  const t = vaultFiles(target.vaultDir);
  const v = current ? vaultFiles(current.vaultDir) : null;

  // Rolling backup of the shared state file before we touch it (kept for manual recovery)
  if (fs.existsSync(live.stateFile)) {
    fs.mkdirSync(path.join(live.dir, 'backups'), { recursive: true });
    fs.copyFileSync(live.stateFile, path.join(live.dir, 'backups', '.claude.json.before-switch'));
  }
  const snapshot = FileSnapshot.capture([live.credentialsFile, live.stateFile, t.credentialsFile, ...(v ? [v.credentialsFile, v.stateFile] : [])]);

  try {
    // 1. Park the current token + profile in its owner's vault
    if (v) {
      io.writeJson(v.credentialsFile, liveCreds);
      const vaultState = readJson(v.stateFile) || {};
      vaultState.hasCompletedOnboarding = true; // lets `claude -p` (usage, Activate) run in the vault
      io.writeJson(v.stateFile, carryAccountKeys(liveState, vaultState));
    }
    // 2. Bring the target's token + profile into the live config
    io.writeJson(live.credentialsFile, readJson(t.credentialsFile));
    io.writeJson(live.stateFile, carryAccountKeys(readJson(t.stateFile), { ...liveState }));
    // 3. The target's token now lives only in ~/.claude
    io.removeFile(t.credentialsFile);
    // 4. Check the result on disk, not our intentions
    verifySwitched(live, target, current);
  } catch (err) {
    try {
      snapshot.restore();
    } catch (restoreErr) {
      throw new Error(`Switch thất bại (${err.message}) và KHÔNG khôi phục được hết (${restoreErr.message}). Bản ~/.claude.json trước switch: ${path.join(live.dir, 'backups', '.claude.json.before-switch')}`, { cause: restoreErr });
    }
    throw new Error(`Switch thất bại, đã khôi phục nguyên trạng: ${err.message}`, { cause: err });
  }
  return { changed: true, from: current?.id ?? null, to: target.id };
}
