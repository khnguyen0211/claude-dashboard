// Account registry (accounts.json) for the single-active-account model.
// - Every Claude Code session uses the ONE live config (~/.claude, see src/infrastructure/claude-code).
// - Each account owns a vault dir (`configDir`, default ~/.claude-<id>) where its OAuth token is
//   parked while another account is active.
// - The active account is not stored anywhere: it is whichever saved account's accountUuid is
//   logged in to the live config. So the dashboard and the `claude-switch` CLI always agree.
// No user-defined names: identity comes from the Claude profile, and a snapshot of it (`profile`)
// is kept so an account stays identifiable after its credentials expire or are logged out.
import fs from 'node:fs';
import { ACCOUNTS_FILE } from '../app-paths.js';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { LiveClaudeConfig } from '../../src/infrastructure/claude-code/live-claude-config.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { fileMtimeMs, writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';
import { readAppDataFile } from '../../src/infrastructure/persistence/app-data-file.ts';

const DEFAULT_ACCOUNTS = [{ id: 'a', configDir: null }];

/**
 * @typedef {{ accountUuid: string, email: string | null, displayName?: string | null, organizationName?: string | null,
 *   subscriptionType?: string | null, rateLimitTier?: string | null }} ProfileSnapshot
 * @typedef {object} RegisteredAccount
 * @property {string} id
 * @property {boolean} draft created by the "connect account" popup, not saved yet
 * @property {ProfileSnapshot | null} profile last known Claude profile snapshot
 * @property {boolean} isActive its token is the one in ~/.claude
 * @property {string} vaultDir where its token is parked while not active
 * @property {string} configDir ~/.claude when active, else the vault
 * @property {string | null} envConfigDir CLAUDE_CONFIG_DIR to run `claude` as this account (null = unset)
 * @property {string} credentialsFile
 * @property {string} stateFile
 * @property {string} projectsDir
 */

/**
 * Resolve the Claude config one account uses: the live config if active, else its vault.
 * @returns {RegisteredAccount}
 */
function resolveAccount(def, activeUuid, layout) {
  // configDir null = account that predates vaults (it used to be ~/.claude itself)
  const vaultDir = def.configDir ? layout.expandHome(def.configDir) : layout.defaultVaultDir(def.id);
  const isActive = Boolean(!def.draft && activeUuid && def.profile?.accountUuid === activeUuid);
  const location = isActive ? layout.live() : layout.vault(vaultDir);
  return {
    id: def.id,
    draft: Boolean(def.draft), // created by the "connect account" popup, not saved yet
    profile: def.profile || null, // last known Claude profile snapshot
    isActive,
    vaultDir,
    configDir: location.dir,
    // Value to put in CLAUDE_CONFIG_DIR when running `claude` as this account (null = unset)
    envConfigDir: location.envConfigDir,
    credentialsFile: location.credentialsFile,
    stateFile: location.stateFile,
    projectsDir: location.projectsDir,
  };
}

let cachedDefs = null;
let cachedMtime = -1;

/** accounts.json, re-read when it changes on disk (the CLI and the server share it). */
function loadDefs() {
  const mtime = fileMtimeMs(ACCOUNTS_FILE);
  if (!cachedDefs || mtime !== cachedMtime) {
    const raw = readAppDataFile(ACCOUNTS_FILE) ?? DEFAULT_ACCOUNTS;
    // Drop legacy fields (e.g. old nickname "label")
    cachedDefs = raw.map(({ id, configDir, draft, profile }) => ({ id, configDir, ...(draft ? { draft } : {}), ...(profile ? { profile } : {}) }));
    cachedMtime = mtime;
  }
  return cachedDefs;
}

function saveDefs(defs) {
  writeJsonAtomic(ACCOUNTS_FILE, defs);
  cachedDefs = defs;
  cachedMtime = fileMtimeMs(ACCOUNTS_FILE);
}

/** @returns {RegisteredAccount[]} */
export function getAccounts() {
  const layout = currentLayout();
  const activeUuid = new LiveClaudeConfig(layout).identity()?.accountUuid;
  return loadDefs().map((d) => resolveAccount(d, activeUuid, layout));
}

/**
 * @param {string} id
 * @returns {RegisteredAccount | null}
 */
export function getAccount(id) {
  return getAccounts().find((a) => a.id === id) || null;
}

/** @returns {RegisteredAccount | null} */
export function getActiveAccount() {
  return getAccounts().find((a) => a.isActive) || null;
}

/**
 * The live config as an account-like object, for readers that care about "the Claude Code
 * config of this machine" (trust, MCP, project memory) rather than about one account.
 * Not a saved account when nobody known is logged in (id "live", no vault): removed in Phase 4 (N7).
 * @returns {RegisteredAccount | (Omit<RegisteredAccount, 'vaultDir'> & { vaultDir: null })}
 */
export function getLiveConfigAccount() {
  const active = getActiveAccount();
  if (active) return active;
  const live = currentLayout().live();
  return {
    id: 'live', draft: false, profile: null, isActive: true, vaultDir: null, configDir: live.dir, envConfigDir: null,
    credentialsFile: live.credentialsFile, stateFile: live.stateFile, projectsDir: live.projectsDir,
  };
}

/**
 * Create a draft account with a fresh vault dir name (~/.claude-acc-N).
 * The dir must not exist yet, so discarding a draft never touches pre-existing data.
 */
export function addDraftAccount() {
  const defs = loadDefs();
  const layout = currentLayout();
  const taken = (id) => defs.some((d) => d.id === id) || fs.existsSync(layout.defaultVaultDir(id));
  let n = 1;
  while (taken(`acc-${n}`)) n++;
  const id = `acc-${n}`;
  saveDefs([...defs, { id, configDir: `~/.claude-${id}`, draft: true }]);
  return getAccount(id);
}

/** Store/refresh the profile snapshot; `commit` also turns a draft into a saved account. */
export function saveProfile(id, profile, { commit = false } = {}) {
  saveDefs(loadDefs().map((d) => {
    if (d.id !== id) return d;
    const next = { ...d, profile };
    if (commit) delete next.draft;
    return next;
  }));
  return getAccount(id);
}

/** Remove from the registry only — the vault dir on disk is handled by the caller. */
export function removeAccount(id) {
  const target = getAccount(id);
  if (!target) throw new DomainError('ACCOUNT_NOT_FOUND');
  if (target.isActive) throw new DomainError('ACTIVE_ACCOUNT_CANNOT_BE_REMOVED');
  saveDefs(loadDefs().filter((d) => d.id !== id));
}

/** The live config dir (~/.claude): shared skills, hooks, settings, projects for every account. */
export function getPrimaryConfigDir() {
  return currentLayout().live().dir;
}
