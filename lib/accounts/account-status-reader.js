// Reads login status + Claude profile for an account WITHOUT exposing tokens.
import fs from 'node:fs';
import { readCredentialsSummary } from '../../src/infrastructure/claude-code/credentials-file.ts';
import { readProfile } from '../../src/infrastructure/claude-code/state-file.ts';

/**
 * Returns a sanitized status object (token facts only; the token never leaves the ACL).
 * Profile fields come from the live profile, falling back to the stored snapshot.
 * A config dir logged in as ANOTHER Claude account than the stored snapshot is reported as
 * `identityMismatch` and not connected: the snapshot is kept, never replaced by the other account.
 */
export function readAccountStatus(account) {
  const creds = readCredentialsSummary(account);
  const loggedIn = creds.loggedIn;
  const live = loggedIn ? readProfile(account) : null;
  const expectedUuid = account.profile?.accountUuid;
  const identityMismatch = Boolean(live && expectedUuid && live.accountUuid !== expectedUuid);
  const profile = identityMismatch ? account.profile : live || account.profile;
  const own = identityMismatch ? null : creds; // plan fields of another account must not leak in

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
