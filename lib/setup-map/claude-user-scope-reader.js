// User level of the setup map: the shared ~/.claude folder ("global") and each saved
// account (its own login, state file, user-scope MCP servers, and how its config dir
// links to ~/.claude — junction = shared, copy = may drift).
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getPrimaryConfigDir } from '../accounts/account-registry.js';
import { readAccountStatus } from '../accounts/account-status-reader.js';
import { readClaudeState } from '../accounts/claude-state-file.js';
import { SHARED_DIRS, COPIED_FILES } from '../accounts/account-config-dir-setup.js';
import { inspectScopeDir, summarizeInstructionsFile, listSyncedSkills } from './claude-scope-dir-inspector.js';

function readInstalledPlugins(configDir) {
  try {
    const json = JSON.parse(fs.readFileSync(path.join(configDir, 'plugins', 'installed_plugins.json'), 'utf8'));
    return Object.entries(json.plugins || {}).map(([id, installs]) => ({
      name: id,
      version: installs[0]?.version || null,
      scope: installs[0]?.scope || null,
    }));
  } catch {
    return [];
  }
}

const filesIn = (dir) => {
  try {
    return fs.readdirSync(dir).filter((n) => !n.startsWith('.'));
  } catch {
    return [];
  }
};

/** ~/.claude: what every project gets, for every account linked to it. */
export function readGlobalScope() {
  const dir = getPrimaryConfigDir();
  return {
    ...inspectScopeDir(dir),
    claudeMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.md')),
    syncedSkills: listSyncedSkills(path.join(dir, 'skills')),
    plugins: readInstalledPlugins(dir),
    hookScripts: filesIn(path.join(dir, 'hooks')),
  };
}

function sameFileContent(a, b) {
  try {
    return fs.readFileSync(a, 'utf8').replace(/\r\n/g, '\n') === fs.readFileSync(b, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    return false;
  }
}

/** How a secondary account's config dir relates to ~/.claude, entry by entry. */
function linksToGlobal(account, primaryDir) {
  const shared = SHARED_DIRS.map((name) => {
    const own = path.join(account.configDir, name);
    const globalExists = fs.existsSync(path.join(primaryDir, name));
    let kind = 'none';
    try {
      kind = fs.lstatSync(own).isSymbolicLink() ? 'junction' : 'own';
    } catch {
      kind = globalExists ? 'missing' : 'none';
    }
    return { name, kind };
  }).filter((l) => l.kind !== 'none');
  const copies = COPIED_FILES.map((name) => {
    const own = path.join(account.configDir, name);
    if (!fs.existsSync(own)) return { name, state: 'missing' };
    return { name, state: sameFileContent(own, path.join(primaryDir, name)) ? 'same' : 'different' };
  });
  return { shared, copies };
}

/** Saved accounts that have connected to Claude at least once (as in the dashboard list). */
export function readAccountScopes() {
  const primaryDir = getPrimaryConfigDir();
  return getAccounts()
    .filter((a) => !a.draft)
    .map((account) => ({ account, status: readAccountStatus(account) }))
    .filter(({ status }) => status.everConnected)
    .map(({ account, status }) => {
      const state = readClaudeState(account);
      return {
        id: account.id,
        isDefault: account.isDefault,
        configDir: account.configDir,
        stateFile: account.stateFiles.find((f) => fs.existsSync(f)) || account.stateFiles[0],
        email: status.email,
        displayName: status.displayName,
        subscriptionType: status.subscriptionType,
        rateLimitTier: status.rateLimitTier,
        connected: status.connected,
        mcpServers: Object.keys(state.mcpServers || {}),
        // Own CLAUDE.md/settings for secondary accounts are copies of ~/.claude's at setup time
        settings: account.isDefault ? null : summarizeSettingsLite(account.configDir),
        ...(account.isDefault ? { shared: [], copies: [] } : linksToGlobal(account, primaryDir)),
      };
    });
}

function summarizeSettingsLite(configDir) {
  try {
    const json = JSON.parse(fs.readFileSync(path.join(configDir, 'settings.json'), 'utf8'));
    return { model: typeof json.model === 'string' ? json.model : null };
  } catch {
    return null;
  }
}
