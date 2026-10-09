// Project-shared auto memory: every account uses <project>/.claude/memory for that project.
// Mechanism (official Claude Code setting): `autoMemoryDirectory` in the project's
// .claude/settings.local.json. Claude Code itself reads it, so it works from any shell or IDE —
// but only once the folder is trusted. Single-active-account model: every account uses the live
// ~/.claude, so trust and "private" memory are read from that one config.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../app-paths.js';
import { getLiveConfigAccount } from '../accounts/account-registry.js';
import { readAccountStatus } from '../accounts/account-status-reader.js';
import { readClaudeState } from '../accounts/claude-state-file.js';
import { findProjectRoot, assertUsableProjectDir, accountProjectDir, pathKey } from './claude-project-paths.js';
import { mergeMemoryDirs, countMemoryFiles } from './project-memory-merge.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { InvalidJsonFileError, readJsonIfExists, readJsonOrNull, writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';

const SETTING = 'autoMemoryDirectory';
// Projects enabled from the dashboard (so folders Claude Code has never opened still get listed)
const REGISTRY_FILE = path.join(DATA_DIR, 'shared-memory-projects.json');

function readRegistry() {
  const roots = readJsonOrNull(REGISTRY_FILE);
  return Array.isArray(roots) ? roots : [];
}

function writeRegistry(roots) {
  writeJsonAtomic(REGISTRY_FILE, [...new Set(roots)]);
}

const sharedMemoryDir = (root) => path.join(root, '.claude', 'memory');
const localSettingsFile = (root) => path.join(root, '.claude', 'settings.local.json');
/** Claude Code requires an absolute path; forward slashes keep the JSON readable. */
const settingValue = (root) => sharedMemoryDir(root).replace(/\\/g, '/');
/** Stable short id for a project root (used to bind passkey step-up to one project). */
export const projectId = (root) => crypto.createHash('sha256').update(pathKey(root)).digest('hex').slice(0, 16);

/** A project's settings file; a broken one is never rewritten (we would drop the owner's keys). */
function readSettings(file) {
  try {
    return readJsonIfExists(file) ?? {};
  } catch (err) {
    if (err instanceof InvalidJsonFileError) throw new DomainError('SETTINGS_FILE_INVALID', { file }, { cause: err });
    throw err;
  }
}

const configAccounts = () => [getLiveConfigAccount()];

/** Per-account view of one project: existing private memory + workspace trust. */
function accountsForProject(root) {
  return configAccounts().map((account) => {
    const status = readAccountStatus(account);
    const projects = readClaudeState(account).projects || {};
    const key = Object.keys(projects).find((k) => pathKey(k) === pathKey(root));
    const privateDir = accountProjectDir(account.configDir, root);
    const privateMemoryDir = privateDir ? path.join(privateDir, 'memory') : null;
    return {
      id: account.id,
      email: status.email,
      trusted: Boolean(key && projects[key].hasTrustDialogAccepted),
      privateMemoryDir,
      privateMemoryFiles: privateMemoryDir ? countMemoryFiles(privateMemoryDir) : 0,
    };
  });
}

export function getProjectMemoryStatus(dir) {
  assertUsableProjectDir(dir);
  const { root, isGitRepo } = findProjectRoot(dir);
  const configured = readSettings(localSettingsFile(root))[SETTING];
  return {
    id: projectId(root),
    root,
    isGitRepo,
    enabled: typeof configured === 'string' && pathKey(configured) === pathKey(sharedMemoryDir(root)),
    otherDirConfigured: typeof configured === 'string' && pathKey(configured) !== pathKey(sharedMemoryDir(root)) ? configured : null,
    sharedMemoryDir: sharedMemoryDir(root),
    sharedMemoryFiles: countMemoryFiles(sharedMemoryDir(root)),
    settingsFile: localSettingsFile(root),
    accounts: accountsForProject(root),
  };
}

/** Keep personal memory out of commits without touching the shared .gitignore. */
function excludeFromGit(root) {
  const exclude = path.join(root, '.git', 'info', 'exclude');
  if (!fs.existsSync(path.join(root, '.git'))) return false;
  const entries = ['.claude/memory/', '.claude/settings.local.json'];
  const current = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : '';
  const missing = entries.filter((e) => !current.split(/\r?\n/).includes(e));
  if (!missing.length) return false;
  fs.mkdirSync(path.dirname(exclude), { recursive: true });
  fs.appendFileSync(exclude, `${current && !current.endsWith('\n') ? '\n' : ''}# Claude shared memory (local only)\n${missing.join('\n')}\n`);
  return true;
}

export function enableProjectMemory(dir) {
  const status = getProjectMemoryStatus(dir);
  const { root } = status;
  const sources = status.accounts.filter((a) => a.privateMemoryFiles > 0).map((a) => ({ dir: a.privateMemoryDir, label: a.id }));
  const merge = mergeMemoryDirs(sources, sharedMemoryDir(root));

  const settings = readSettings(localSettingsFile(root)); // keep every other key
  settings[SETTING] = settingValue(root);
  writeJsonAtomic(localSettingsFile(root), settings);

  writeRegistry([...readRegistry(), root]);
  return { ...getProjectMemoryStatus(root), merge, gitExcludeUpdated: status.isGitRepo ? excludeFromGit(root) : false };
}

/** Stops sharing: removes only our setting. Memory files stay in <project>/.claude/memory. */
export function disableProjectMemory(dir) {
  const status = getProjectMemoryStatus(dir);
  if (!status.enabled) throw new DomainError('PROJECT_MEMORY_NOT_ENABLED');
  const settings = readSettings(status.settingsFile);
  delete settings[SETTING];
  if (Object.keys(settings).length) writeJsonAtomic(status.settingsFile, settings);
  else fs.rmSync(status.settingsFile);
  writeRegistry(readRegistry().filter((r) => pathKey(r) !== pathKey(status.root)));
  return getProjectMemoryStatus(status.root);
}

/** Projects Claude Code has opened with any saved account, split into enabled / suggestions. */
export function listKnownProjects() {
  const roots = new Map();
  const candidates = [...readRegistry(), ...configAccounts().flatMap((a) => Object.keys(readClaudeState(a).projects || {}))];
  for (const p of candidates) {
    try {
      assertUsableProjectDir(p); // also skips folders that no longer exist
    } catch {
      continue;
    }
    const { root } = findProjectRoot(p);
    roots.set(pathKey(root), root);
  }
  const enabled = [];
  const suggestions = [];
  for (const root of roots.values()) {
    const s = getProjectMemoryStatus(root);
    (s.enabled ? enabled : suggestions).push(s.enabled ? s : root);
  }
  enabled.sort((a, b) => a.root.localeCompare(b.root));
  suggestions.sort((a, b) => a.localeCompare(b));
  return { enabled, suggestions };
}
