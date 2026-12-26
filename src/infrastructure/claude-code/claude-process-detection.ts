// Which OS processes are Claude Code (owner's decision D6: a switch closes ALL of them; only the
// process doing the switch survives). Claude Code processes keep the old token in memory and would
// write it back over the new one. Out of scope and never matched: the Claude desktop app
// (WindowsApps), which signs in separately.
import type { ProcessRecord } from '../os/process-list.ts';
import { ProcessTree } from '../os/process-tree.ts';

type Identity = Pick<ProcessRecord, 'Name' | 'ExecutablePath' | 'CommandLine'>;

const norm = (s: string | null | undefined) =>
  String(s || '')
    .toLowerCase()
    .replace(/\//g, '\\');

/** The desktop app: the store package, and the folder its older installer used. */
const DESKTOP_APP = ['\\windowsapps\\', '\\anthropicclaude\\'];
/**
 * Where Claude Code's installers put it (setup docs: native, WinGet `Anthropic.ClaudeCode`, npm) and the VS Code extension. A
 * program updated while it runs keeps being reported under its first path (measured on Windows 11, 26/12/2026).
 */
const KNOWN_PLACES = [
  'claude-code',
  '\\.local\\bin\\claude.exe',
  '\\winget\\packages\\anthropic.claudecode',
  '\\winget\\links\\claude.exe',
];

/**
 * yes = Claude Code; no = something else, the desktop app included; unknown = a `claude` program in no place known here: it is
 * shown to the owner, never ignored in silence and never closed without being asked for (decision 97).
 */
export function claudeCodeProcess(p: Identity): 'yes' | 'no' | 'unknown' {
  const name = String(p.Name || '').toLowerCase();
  const exe = norm(p.ExecutablePath);
  const cmd = norm(p.CommandLine);
  if (DESKTOP_APP.some((place) => exe.includes(place))) return 'no';
  if (name === 'claude.exe' || name === 'claude')
    return KNOWN_PLACES.some((place) => exe.includes(place)) || cmd.includes('claude-code') ? 'yes' : 'unknown';
  if (name === 'node.exe' || name === 'node') return /@anthropic-ai\\claude-code\\cli\.(m?js)/.test(cmd) ? 'yes' : 'no';
  return 'no';
}

/**
 * Started under another program's name ("rg --ant-search-server": the search a session runs, seen with 2.1.358). It holds no
 * token and ends with the session that started it, so it is not one more thing to close. Judged by the name only, not by what
 * the helper is: another one Claude Code adds later is covered too.
 */
export const runsUnderAnotherName = (p: Pick<ProcessRecord, 'CommandLine'>): boolean => {
  const name = /^[\w.-]+(?=\s|$)/.exec(p.CommandLine ?? '')?.[0].toLowerCase();
  return name !== undefined && !name.startsWith('claude') && !name.startsWith('node');
};

/**
 * `claude agents --json`, `claude --version`: Claude Code answering a question of this app (or of another copy of it), gone in a
 * second, without a token. The list is made while they run, so they would be found in it.
 */
export const isQuestionToClaude = (p: Pick<ProcessRecord, 'CommandLine'>): boolean =>
  /^("[^"]+"|\S+)\s+(agents\s+--json|--version)\s*$/i.test(p.CommandLine ?? '');

/** The Claude in Chrome bridge (`claude --chrome-native-host`): Chrome starts it again on demand. */
export const isChromeBridge = (p: Pick<ProcessRecord, 'CommandLine'>): boolean => norm(p.CommandLine).includes('--chrome-native-host');

/** PIDs of `pid` and all its ancestors (validated links, see ProcessTree). */
export const ancestorPids = (processes: readonly ProcessRecord[], pid: number): Set<number> => new ProcessTree(processes).ancestorsOf(pid);
