// Which Claude Code processes an account switch will close, with enough detail to show the user
// first (session name, folder, kind). Two sources, merged by pid:
//   - OS process list: the authority on WHAT runs (catches every Claude Code process, including
//     ones `claude agents` does not list: the Chrome bridge, `claude -p` runs, `claude auth login`)
//   - `claude agents --json`: Claude Code's own description of its sessions (cwd, name, status)
import type { ClaudeSession } from '../../application/ports/claude-session-manager.ts';
import { listAllProcesses, type ProcessRecord } from '../os/process-list.ts';
import { homeDir } from '../system/home-dir.ts';
import { readClaudeAgents, type ClaudeAgent } from './claude-agents-reader.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';
import { ancestorPids, isChromeBridge, isClaudeCodeProcess } from './claude-process-detection.ts';

/** A running Claude Code process as the switch shows it (the port's ClaudeSession). */
export type ClaudeCodeSession = ClaudeSession;

export interface ClaudeCodeSessionList {
  readonly sessions: ClaudeCodeSession[];
  /** The process snapshot the sessions come from (the termination plan needs the tree). */
  readonly processes: ProcessRecord[];
  readonly agentsError: string | null;
}

/** Pure merge of the two sources. */
export function buildSessionInventory({
  processes,
  agents,
  selfPid,
}: {
  processes: readonly ProcessRecord[];
  agents: readonly ClaudeAgent[];
  selfPid: number;
}): ClaudeCodeSession[] {
  const agentByPid = new Map(agents.map((a) => [a.pid, a]));
  const ancestors = ancestorPids([...processes], selfPid);
  return processes
    .filter((p) => p.ProcessId !== selfPid && isClaudeCodeProcess(p))
    .map((p) => {
      const agent = agentByPid.get(p.ProcessId);
      return {
        pid: p.ProcessId,
        kind: agent?.kind || (isChromeBridge(p) ? 'chrome-bridge' : 'process'),
        name: agent?.name ?? null,
        sessionId: agent?.sessionId ?? null,
        cwd: agent?.cwd ?? null,
        status: agent?.status ?? null,
        isAncestor: ancestors.has(p.ProcessId),
        commandLine: String(p.CommandLine || p.ExecutablePath || p.Name),
      };
    })
    .sort((a, b) => a.pid - b.pid);
}

/** Live inventory of this machine. */
export async function listClaudeCodeSessions(
  cli: ClaudeCliRunner,
  { selfPid = process.pid }: { selfPid?: number } = {},
): Promise<ClaudeCodeSessionList> {
  const [processes, { agents, error }] = await Promise.all([listAllProcesses(), readClaudeAgents(cli, homeDir())]);
  return { sessions: buildSessionInventory({ processes, agents, selfPid }), processes, agentsError: error };
}

/** Sessions running now that the user did not see in the preview (null preview = no check). */
export function findUnconfirmedSessions(
  sessions: readonly ClaudeCodeSession[],
  confirmedPids: readonly number[] | null,
): ClaudeCodeSession[] {
  if (!confirmedPids) return [];
  const confirmed = new Set(confirmedPids.map(Number));
  return sessions.filter((s) => !confirmed.has(s.pid));
}
