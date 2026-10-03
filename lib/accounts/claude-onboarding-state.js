// Claude Code shows its first-run onboarding (theme + "Select login method") whenever
// `hasCompletedOnboarding` is not true in the account's state file — even when valid
// credentials exist. `claude auth login` (used by the dashboard) never sets that flag,
// so after a successful login we mark onboarding complete, mirroring the default account.
// Only touches secondary accounts' <configDir>/.claude.json; never the default ~/.claude.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_STATE_FILE = path.join(os.homedir(), '.claude.json');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** Write via temp file + rename so a crash never leaves a half-written state file. */
function writeJsonAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

/**
 * Ensures the account's state file marks onboarding complete.
 * @returns true if the file was changed.
 */
export function ensureOnboardingComplete(account, { defaultStateFile = DEFAULT_STATE_FILE } = {}) {
  if (account.isDefault) return false;
  const stateFile = path.join(account.configDir, '.claude.json');
  if (!fs.existsSync(path.join(account.configDir, '.credentials.json'))) return false; // not logged in

  const state = readJson(stateFile) ?? {};
  if (state.hasCompletedOnboarding === true) return false;

  const reference = readJson(defaultStateFile) ?? {};
  state.hasCompletedOnboarding = true;
  if (reference.lastOnboardingVersion) state.lastOnboardingVersion = reference.lastOnboardingVersion;
  writeJsonAtomic(stateFile, state);
  return true;
}
