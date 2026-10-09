// Claude Code shows its first-run onboarding (theme + "Select login method") whenever
// `hasCompletedOnboarding` is not true in the state file — even when valid credentials exist.
// `claude auth login` (used by the dashboard) never sets that flag, so after a successful login
// we mark onboarding complete in the account's vault, mirroring the live ~/.claude.json.
// Only touches vault <dir>/.claude.json files; never the live ~/.claude.json.
import fs from 'node:fs';
import path from 'node:path';
import { liveConfigPaths } from './claude-live-config.js';
import { readJsonOrNull, writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';

/**
 * Ensures the account's vault state file marks onboarding complete.
 * @returns true if the file was changed.
 */
export function ensureOnboardingComplete(account, { defaultStateFile = liveConfigPaths().stateFile } = {}) {
  if (account.isActive) return false;
  const dir = account.vaultDir ?? account.configDir;
  const stateFile = path.join(dir, '.claude.json');
  if (!fs.existsSync(path.join(dir, '.credentials.json'))) return false; // not logged in

  const state = readJsonOrNull(stateFile) ?? {};
  if (state.hasCompletedOnboarding === true) return false;

  const reference = readJsonOrNull(defaultStateFile) ?? {};
  state.hasCompletedOnboarding = true;
  if (reference.lastOnboardingVersion) state.lastOnboardingVersion = reference.lastOnboardingVersion;
  writeJsonAtomic(stateFile, state);
  return true;
}
