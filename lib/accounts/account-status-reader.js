// Reads login status + Claude profile for an account WITHOUT exposing tokens.
import fs from 'node:fs';
import { readJsonOrNull } from '../../src/infrastructure/persistence/json-file.ts';

/** Current Claude profile cached by Claude Code in its state file (.claude.json → oauthAccount). */
export function readLiveProfile(account) {
  const stateFile = account.stateFiles.find((f) => fs.existsSync(f));
  const p = stateFile ? readJsonOrNull(stateFile)?.oauthAccount : null;
  if (!p?.accountUuid) return null;
  return {
    accountUuid: p.accountUuid,
    email: p.emailAddress ?? null,
    displayName: p.displayName ?? p.fullName ?? null,
    organizationName: p.organizationName ?? null,
  };
}

/**
 * Returns a sanitized status object. Only non-secret fields are copied out;
 * accessToken / refreshToken never leave this function.
 * Profile fields come from the live profile, falling back to the stored snapshot.
 * A config dir logged in as ANOTHER Claude account than the stored snapshot is reported as
 * `identityMismatch` and not connected: the snapshot is kept, never replaced by the other account.
 */
export function readAccountStatus(account) {
  const creds = readJsonOrNull(account.credentialsFile);
  const oauth = creds?.claudeAiOauth;
  const loggedIn = Boolean(oauth?.refreshToken || oauth?.accessToken);
  const live = loggedIn ? readLiveProfile(account) : null;
  const expectedUuid = account.profile?.accountUuid;
  const identityMismatch = Boolean(live && expectedUuid && live.accountUuid !== expectedUuid);
  const profile = identityMismatch ? account.profile : live || account.profile;
  const own = identityMismatch ? null : oauth; // plan fields of another account must not leak in

  return {
    id: account.id,
    isActive: account.isActive, // THE account of this machine (its token is in ~/.claude)
    configDir: account.configDir,
    vaultDir: account.vaultDir,
    configDirExists: fs.existsSync(account.configDir),
    loggedIn,
    connected: Boolean(loggedIn && live && !identityMismatch), // logged in as THIS account, profile available
    identityMismatch,
    everConnected: Boolean(profile), // has a known Claude identity (now or before)
    accountUuid: profile?.accountUuid ?? null,
    email: profile?.email ?? null,
    displayName: profile?.displayName ?? null,
    organizationName: profile?.organizationName ?? null,
    subscriptionType: own?.subscriptionType ?? profile?.subscriptionType ?? null,
    rateLimitTier: own?.rateLimitTier ?? profile?.rateLimitTier ?? null,
  };
}
