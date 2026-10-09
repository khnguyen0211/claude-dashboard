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

/** Pure filter over one process record. */
export function isClaudeCodeProcess(p: Identity): boolean {
  const name = String(p.Name || '').toLowerCase();
  const exe = norm(p.ExecutablePath);
  const cmd = norm(p.CommandLine);
  if (exe.includes('\\windowsapps\\')) return false; // Claude desktop app (Electron)
  if (name === 'claude.exe' || name === 'claude') {
    // npm (@anthropic-ai\claude-code), VS Code extension (anthropic.claude-code-*), native installer
    return exe.includes('claude-code') || exe.endsWith('\\.local\\bin\\claude.exe') || cmd.includes('claude-code');
  }
  if (name === 'node.exe' || name === 'node') return /@anthropic-ai\\claude-code\\cli\.(m?js)/.test(cmd);
  return false;
}

/** The Claude in Chrome bridge (`claude --chrome-native-host`): Chrome starts it again on demand. */
export const isChromeBridge = (p: Pick<ProcessRecord, 'CommandLine'>): boolean => norm(p.CommandLine).includes('--chrome-native-host');

/** PIDs of `pid` and all its ancestors (validated links, see ProcessTree). */
export const ancestorPids = (processes: readonly ProcessRecord[], pid: number): Set<number> => new ProcessTree(processes).ancestorsOf(pid);
