// Account registry (accounts.json). An account = one Claude Code config dir.
// No user-defined names: identity comes from the Claude profile, and a snapshot
// of it (`profile`) is stored once the account has connected, so the dashboard
// can still identify it if the credentials later expire or are logged out.
// configDir = null means the default Claude Code location (~/.claude, no CLAUDE_CONFIG_DIR).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ACCOUNTS_FILE } from '../app-paths.js';

const HOME = os.homedir();
const DEFAULT_ACCOUNTS = [{ id: 'a', configDir: null }];

/** Expand a leading "~" to the user's home directory. */
function expandHome(p) {
  return p.startsWith('~') ? path.join(HOME, p.slice(1)) : p;
}

/** Resolve all filesystem paths Claude Code uses for one account. */
function resolveAccount(def) {
  const isDefault = !def.configDir;
  const configDir = isDefault ? path.join(HOME, '.claude') : expandHome(def.configDir);
  return {
    id: def.id,
    draft: Boolean(def.draft), // created by the "connect account" popup, not saved yet
    profile: def.profile || null, // last known Claude profile snapshot
    isDefault,
    configDir,
    // Value to put in CLAUDE_CONFIG_DIR when launching (null = unset the variable)
    envConfigDir: isDefault ? null : configDir,
    credentialsFile: path.join(configDir, '.credentials.json'),
    // Global state file: ~/.claude.json by default, <configDir>/.claude.json when CLAUDE_CONFIG_DIR is set
    stateFiles: isDefault
      ? [path.join(HOME, '.claude.json'), path.join(configDir, '.config.json')]
      : [path.join(configDir, '.claude.json'), path.join(configDir, '.config.json')],
    projectsDir: path.join(configDir, 'projects'),
  };
}

let cachedDefs = null;
let cached = null;

function loadDefs() {
  if (!cachedDefs) {
    const raw = fs.existsSync(ACCOUNTS_FILE) ? JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8')) : DEFAULT_ACCOUNTS;
    // Drop legacy fields (e.g. old nickname "label")
    cachedDefs = raw.map(({ id, configDir, draft, profile }) => ({ id, configDir, ...(draft ? { draft } : {}), ...(profile ? { profile } : {}) }));
  }
  return cachedDefs;
}

function saveDefs(defs) {
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(defs, null, 2) + '\n');
  cachedDefs = defs;
  cached = null;
}

export function getAccounts() {
  if (!cached) cached = loadDefs().map(resolveAccount);
  return cached;
}

export function getAccount(id) {
  return getAccounts().find((a) => a.id === id) || null;
}

/**
 * Create a draft account with a fresh config dir name (~/.claude-acc-N).
 * The dir must not exist yet, so discarding a draft never touches pre-existing data.
 */
export function addDraftAccount() {
  const defs = loadDefs();
  const taken = (id) => defs.some((d) => d.id === id) || fs.existsSync(path.join(HOME, `.claude-${id}`));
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

/** Remove from the registry only — the config dir on disk is handled by the caller. */
export function removeAccount(id) {
  const defs = loadDefs();
  const target = defs.find((d) => d.id === id);
  if (!target) throw new Error('Account không tồn tại');
  if (!target.configDir) throw new Error('Không thể gỡ account mặc định');
  saveDefs(defs.filter((d) => d.id !== id));
}

/** The default account's config dir — source for shared skills/hooks/settings. */
export function getPrimaryConfigDir() {
  return path.join(HOME, '.claude');
}
