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
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { hasOauthToken } from '../../src/infrastructure/claude-code/credentials-file.ts';
import { profileFromState, readProfile } from '../../src/infrastructure/claude-code/state-file.ts';
import { AccountScopedKeyPolicy } from '../../src/infrastructure/claude-code/account-scoped-key-policy.ts';
import { FileSnapshot } from '../../src/infrastructure/persistence/file-snapshot.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { readJsonOrNull, writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';

// ~/.claude.json keys that belong to the logged-in account travel with the token; everything else
// (projects, trust, MCP, tips…) stays shared. The list is data: account-scoped-state-keys.json.
const KEY_POLICY = AccountScopedKeyPolicy.load();

const defaultIo = {
  writeJson: writeJsonAtomic,
  removeFile: (file) => fs.rmSync(file, { force: true }),
};

const vaultFiles = (vaultDir) => currentLayout().vault(vaultDir);

const emailOf = (account) => account.profile?.email || account.id;

/** Throws a DomainError when `target` cannot become active. */
function assertSwitchable(target, live, liveCreds, liveState, accounts) {
  const t = vaultFiles(target.vaultDir);
  if (!hasOauthToken(readJsonOrNull(t.credentialsFile))) {
    throw new DomainError('TARGET_NOT_LOGGED_IN', { email: emailOf(target), vaultDir: target.vaultDir });
  }
  const vaultUuid = readProfile(t)?.accountUuid;
  if (!vaultUuid) throw new DomainError('TARGET_PROFILE_MISSING', { stateFile: t.stateFile });
  if (vaultUuid !== target.profile?.accountUuid) {
    throw new DomainError('VAULT_HOLDS_OTHER_ACCOUNT', { vaultDir: target.vaultDir, email: emailOf(target) });
  }
  if (fs.existsSync(live.stateFile) && !liveState) {
    throw new DomainError('LIVE_STATE_INVALID', { file: live.stateFile });
  }
  if (hasOauthToken(liveCreds)) {
    const owner = profileFromState(liveState ?? {});
    if (!owner || !accounts.some((a) => a.profile?.accountUuid === owner.accountUuid)) {
      const who = owner?.email || 'một account không rõ';
      throw new DomainError('UNKNOWN_LIVE_ACCOUNT', { who });
    }
  }
}

/** Throws when the files on disk do not show a completed switch to `target`. */
function verifySwitched(live, target, current) {
  const liveUuid = readProfile(live)?.accountUuid;
  if (!hasOauthToken(readJsonOrNull(live.credentialsFile)) || liveUuid !== target.profile.accountUuid) {
    throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'live-not-target', email: emailOf(target) });
  }
  if (fs.existsSync(vaultFiles(target.vaultDir).credentialsFile)) throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'target-token-still-in-vault', email: emailOf(target) });
  if (current && !hasOauthToken(readJsonOrNull(vaultFiles(current.vaultDir).credentialsFile))) {
    throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'current-token-not-parked', email: emailOf(current) });
  }
}

/**
 * @param target   account to activate: { id, vaultDir, profile: { accountUuid, email } }
 * @param accounts all saved accounts (same shape), used to find who owns the live token
 * @param io       { writeJson, removeFile } — injectable for failure tests
 * @returns { changed, from, to } account ids
 */
export function switchActiveAccount({ target, accounts, live = currentLayout().live(), io = defaultIo }) {
  const liveCreds = readJsonOrNull(live.credentialsFile);
  const liveState = fs.existsSync(live.stateFile) ? readJsonOrNull(live.stateFile) : {};
  const liveUuid = hasOauthToken(liveCreds) ? profileFromState(liveState ?? {})?.accountUuid : null;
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
      const vaultState = readJsonOrNull(v.stateFile) || {};
      vaultState.hasCompletedOnboarding = true; // lets `claude -p` (usage, Activate) run in the vault
      io.writeJson(v.stateFile, KEY_POLICY.carry(liveState, vaultState));
    }
    // 2. Bring the target's token + profile into the live config
    io.writeJson(live.credentialsFile, readJsonOrNull(t.credentialsFile));
    io.writeJson(live.stateFile, KEY_POLICY.carry(readJsonOrNull(t.stateFile), { ...liveState }));
    // 3. The target's token now lives only in ~/.claude
    io.removeFile(t.credentialsFile);
    // 4. Check the result on disk, not our intentions
    verifySwitched(live, target, current);
  } catch (err) {
    try {
      snapshot.restore();
    } catch (restoreErr) {
      const backupFile = path.join(live.dir, 'backups', '.claude.json.before-switch');
      throw new DomainError('SWITCH_FAILED_NOT_RESTORED', { backupFile, restoreError: restoreErr.message }, { cause: err });
    }
    throw new DomainError('SWITCH_FAILED_RESTORED', {}, { cause: err });
  }
  return { changed: true, from: current?.id ?? null, to: target.id };
}
