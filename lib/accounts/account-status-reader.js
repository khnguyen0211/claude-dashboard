// Reads login status + Claude profile for an account WITHOUT exposing tokens.
import fs from 'node:fs';

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Current Claude profile cached by Claude Code in its state file (.claude.json → oauthAccount). */
export function readLiveProfile(account) {
  const stateFile = account.stateFiles.find((f) => fs.existsSync(f));
  const p = stateFile ? readJson(stateFile)?.oauthAccount : null;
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
 */
export function readAccountStatus(account) {
  const creds = readJson(account.credentialsFile);
  const oauth = creds?.claudeAiOauth;
  const loggedIn = Boolean(oauth?.refreshToken || oauth?.accessToken);
  const live = loggedIn ? readLiveProfile(account) : null;
  const profile = live || account.profile;

  return {
    id: account.id,
    isActive: account.isActive, // THE account of this machine (its token is in ~/.claude)
    configDir: account.configDir,
    vaultDir: account.vaultDir,
    configDirExists: fs.existsSync(account.configDir),
    loggedIn,
    connected: Boolean(loggedIn && live), // logged in AND Claude profile available
    everConnected: Boolean(profile), // has a known Claude identity (now or before)
    accountUuid: profile?.accountUuid ?? null,
    email: profile?.email ?? null,
    displayName: profile?.displayName ?? null,
    organizationName: profile?.organizationName ?? null,
    subscriptionType: oauth?.subscriptionType ?? profile?.subscriptionType ?? null,
    rateLimitTier: oauth?.rateLimitTier ?? profile?.rateLimitTier ?? null,
  };
}
