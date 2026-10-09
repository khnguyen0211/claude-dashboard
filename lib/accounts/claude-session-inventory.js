// Which Claude Code processes an account switch will close, with enough detail to show the user
// first (session name, folder, kind). Two sources, merged by pid:
//   - OS process list: the authority on WHAT runs (catches every Claude Code process, including
//     ones `claude agents` does not list: the Chrome bridge, `claude -p` runs, `claude auth login`)
//   - `claude agents --json`: Claude Code's own description of its sessions (cwd, name, status)
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { isClaudeCodeProcess, isChromeBridge, ancestorPids } from '../../src/infrastructure/claude-code/claude-process-detection.ts';
import { readClaudeAgents } from './claude-agents-reader.js';

/**
 * Pure merge. `kind`: the `claude agents` kind ("interactive", "background") when listed there,
 * otherwise "chrome-bridge" or "process".
 */
export function buildSessionInventory({ processes, agents, selfPid }) {
  const agentByPid = new Map(agents.map((a) => [a.pid, a]));
  const ancestors = ancestorPids(processes, selfPid);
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
        isAncestor: ancestors.has(p.ProcessId), // the session this dashboard/CLI was started from
        commandLine: String(p.CommandLine || p.ExecutablePath || p.Name),
      };
    })
    .sort((a, b) => a.pid - b.pid);
}

/** Live inventory. `processes` is returned too: the termination plan needs the process tree. */
export async function listClaudeCodeSessions({ selfPid = process.pid } = {}) {
  const [processes, { agents, error }] = await Promise.all([listAllProcesses(), readClaudeAgents()]);
  return { sessions: buildSessionInventory({ processes, agents, selfPid }), processes, agentsError: error };
}

/** Sessions running now that the user did not see in the preview (null preview = no check). */
export function findUnconfirmedSessions(sessions, confirmedPids) {
  if (!confirmedPids) return [];
  const confirmed = new Set(confirmedPids.map(Number));
  return sessions.filter((s) => !confirmed.has(s.pid));
}
