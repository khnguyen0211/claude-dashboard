// User level of the setup map: the shared ~/.claude folder ("global") and each saved account.
// Single-active-account model: the active account's token is in ~/.claude and every session
// uses that config; other accounts only park their token in a vault dir (~/.claude-<id>).
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getPrimaryConfigDir } from '../accounts/account-registry.js';
import { readAccountStatus } from '../accounts/account-status-reader.js';
import { readState } from '../../src/infrastructure/claude-code/state-file.ts';
import { inspectScopeDir, summarizeInstructionsFile, listSyncedSkills } from './claude-scope-dir-inspector.js';
import { readJsonOrNull } from '../../src/infrastructure/persistence/json-file.ts';

function readInstalledPlugins(configDir) {
  const json = readJsonOrNull(path.join(configDir, 'plugins', 'installed_plugins.json'));
  return Object.entries(json?.plugins || {}).map(([id, installs]) => ({
    name: id,
    version: installs?.[0]?.version || null,
    scope: installs?.[0]?.scope || null,
  }));
}

const filesIn = (dir) => {
  try {
    return fs.readdirSync(dir).filter((n) => !n.startsWith('.'));
  } catch {
    return [];
  }
};

/** ~/.claude: what every project gets, whichever account is active. */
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

/** Saved accounts that have connected to Claude at least once (as in the dashboard list). */
export function readAccountScopes() {
  return getAccounts()
    .filter((a) => !a.draft)
    .map((account) => ({ account, status: readAccountStatus(account) }))
    .filter(({ status }) => status.everConnected)
    .map(({ account, status }) => ({
      id: account.id,
      isActive: account.isActive,
      configDir: account.configDir, // ~/.claude when active, else the vault
      vaultDir: account.vaultDir,
      stateFile: account.stateFile,
      email: status.email,
      displayName: status.displayName,
      subscriptionType: status.subscriptionType,
      rateLimitTier: status.rateLimitTier,
      connected: status.connected,
      // User-scope MCP servers live in the shared ~/.claude.json: only meaningful for the active account
      mcpServers: account.isActive ? Object.keys(readState(account).mcpServers || {}) : [],
    }));
}
