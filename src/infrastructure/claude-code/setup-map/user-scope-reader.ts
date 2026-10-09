// User level of the setup map: the shared ~/.claude folder ("global") and each saved account.
// Single-active-account model: every session uses ~/.claude; other accounts only park a token.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonOrNull } from '../../persistence/json-file.ts';
import { readState } from '../state-file.ts';
import { summarizeInstructionsFile } from './markdown-meta.ts';
import { inspectScopeDir, listSyncedSkills } from './scope-dir-inspector.ts';
import type { SetupMapSources } from './setup-map-sources.ts';

interface InstalledPlugins {
  readonly plugins?: Record<string, Array<{ version?: string; scope?: string }>>;
}

function readInstalledPlugins(configDir: string) {
  const json = readJsonOrNull(path.join(configDir, 'plugins', 'installed_plugins.json')) as InstalledPlugins | null;
  return Object.entries(json?.plugins || {}).map(([id, installs]) => ({
    name: id,
    version: installs?.[0]?.version || null,
    scope: installs?.[0]?.scope || null,
  }));
}

function filesIn(dir: string): string[] {
  try {
    return fs.readdirSync(dir).filter((n) => !n.startsWith('.'));
  } catch {
    return [];
  }
}

/** ~/.claude: what every project gets, whichever account is active. */
export function readGlobalScope({ live }: Pick<SetupMapSources, 'live'>) {
  const dir = live.dir;
  return {
    ...inspectScopeDir(dir),
    claudeMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.md')),
    syncedSkills: listSyncedSkills(path.join(dir, 'skills')),
    plugins: readInstalledPlugins(dir),
    hookScripts: filesIn(path.join(dir, 'hooks')),
  };
}

/** Saved accounts that have connected at least once; user MCP servers only for the active one. */
export function readAccountScopes({ accounts }: Pick<SetupMapSources, 'accounts'>) {
  return accounts().map((account) => ({
    ...account,
    // User-scope MCP servers live in the shared ~/.claude.json: only meaningful for the active account
    mcpServers: account.isActive ? Object.keys((readState(account).mcpServers as Record<string, unknown>) || {}) : [],
  }));
}
