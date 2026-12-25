// Files of an account's config that follow ~/.claude, one way: the instructions through an import, settings as a copy,
// folder trust and MCP servers inside the state file. Everything else in the account's files stays as it is.
import fs from 'node:fs';
import path from 'node:path';
import type { ClaudeConfigLocation } from '../../../application/ports/claude-config-location.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { readJsonOrNull, writeFileAtomic, writeJsonAtomic } from '../../persistence/json-file.ts';
import { pathKey } from '../../system/path-key.ts';
import type { ClaudeState } from '../account-scoped-key-policy.ts';
import { setAside } from './shared-folder-links.ts';

const INSTRUCTIONS = 'CLAUDE.md';
/** Claude Code's own advice for a second config folder (memory docs, "Claude isn't following my CLAUDE.md"). */
const INSTRUCTIONS_IMPORT = '@~/.claude/CLAUDE.md';

/** With another config folder Claude Code no longer reads ~/.claude/CLAUDE.md (2.1.347): import it. */
export function shareInstructions(vaultDir: string, liveDir: string): void {
  if (!fs.existsSync(path.join(liveDir, INSTRUCTIONS))) return;
  const own = path.join(vaultDir, INSTRUCTIONS);
  if (fs.existsSync(own)) {
    if (fs.readFileSync(own, 'utf8').includes(INSTRUCTIONS_IMPORT)) return;
    setAside(own);
  }
  writeFileAtomic(own, `${INSTRUCTIONS_IMPORT}\n`);
}

/** Copies `name` when it differs; the account's own version is kept once, the first time. */
export function copyFromLive(vaultDir: string, liveDir: string, name: string): void {
  const source = path.join(liveDir, name);
  if (!fs.existsSync(source)) return;
  const wanted = fs.readFileSync(source);
  const own = path.join(vaultDir, name);
  if (fs.existsSync(own)) {
    if (fs.readFileSync(own).equals(wanted)) return;
    if (!fs.existsSync(`${own}.before-sharing`)) setAside(own);
  }
  writeFileAtomic(own, wanted);
}

export interface SharedStateKeys {
  readonly values: readonly string[];
  readonly projectValues: readonly string[];
  readonly projectFlags: readonly string[];
}

type Entry = Record<string, unknown>;
const isObject = (value: unknown): value is Entry => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Trust and MCP of every folder, as ~/.claude knows them; a folder accepted in the account's own terminal stays accepted. */
function shareProjects(own: ClaudeState, live: ClaudeState, keys: SharedStateKeys): void {
  if (!isObject(live.projects)) return;
  const projects: Entry = isObject(own.projects) ? own.projects : {};
  const byFolder = new Map(Object.keys(projects).map((k) => [pathKey(k), k]));
  for (const [folder, source] of Object.entries(live.projects)) {
    if (!isObject(source)) continue;
    const key = byFolder.get(pathKey(folder)) ?? folder;
    const entry: Entry = isObject(projects[key]) ? { ...projects[key] } : {};
    for (const name of keys.projectValues) if (name in source) entry[name] = source[name];
    for (const name of keys.projectFlags) if (source[name] === true) entry[name] = true;
    projects[key] = entry;
  }
  own.projects = projects;
}

/** Writes only when something changed: the account may have a session running that writes the same file. */
export function shareState(
  vault: Pick<ClaudeConfigLocation, 'stateFile'>,
  live: Pick<ClaudeConfigLocation, 'stateFile'>,
  keys: SharedStateKeys,
): void {
  const source = readJsonOrNull(live.stateFile);
  if (!isObject(source)) return; // logged out, or being written right now: the account keeps what it has
  const own = readJsonOrNull(vault.stateFile);
  if (!isObject(own)) throw new DomainError('STATE_FILE_UNREADABLE', { file: vault.stateFile });
  const before = JSON.stringify(own);
  for (const name of keys.values) {
    if (name in source) own[name] = source[name];
    else delete own[name];
  }
  shareProjects(own, source, keys);
  if (JSON.stringify(own) !== before) writeJsonAtomic(vault.stateFile, own, { trailingNewline: false });
}
