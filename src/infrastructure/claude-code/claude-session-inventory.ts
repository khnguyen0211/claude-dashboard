// Which Claude Code processes an account switch will close, with enough detail to show the user
// first (session name, folder, kind). Two sources, merged by pid:
//   - OS process list: the authority on WHAT runs (catches every Claude Code process, including
//     ones `claude agents` does not list: the Chrome bridge, `claude -p` runs, `claude auth login`)
//   - `claude agents --json`: Claude Code's own description of its sessions (cwd, name, status), asked for ~/.claude and
//     for every other account whose config folder has session files (terminals of their own, plans/16)
import fs from 'node:fs';
import path from 'node:path';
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

/** An account that may run next to the machine's one, with its own config folder. */
export interface OtherAccountConfig {
  readonly id: string;
  readonly email: string;
  readonly configDir: string;
}

/** Claude Code keeps a file per running session there (claude-directory docs): none = nothing to ask, no process started. */
function mayHaveSessions({ configDir }: OtherAccountConfig): boolean {
  try {
    return fs.readdirSync(path.join(configDir, 'sessions')).length > 0;
  } catch {
    return false;
  }
}

type DescribedAgent = ClaudeAgent & { readonly account?: ClaudeSession['account'] };

/** Pure merge of the two sources. */
export function buildSessionInventory({
  processes,
  agents,
  selfPid,
}: {
  processes: readonly ProcessRecord[];
  agents: readonly DescribedAgent[];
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
        account: agent?.account ?? null,
        isAncestor: ancestors.has(p.ProcessId),
        commandLine: String(p.CommandLine || p.ExecutablePath || p.Name),
      };
    })
    .sort((a, b) => a.pid - b.pid);
}

/** Live inventory of this machine. */
export async function listClaudeCodeSessions(
  cli: ClaudeCliRunner,
  { selfPid = process.pid, others = [] }: { selfPid?: number; others?: readonly OtherAccountConfig[] } = {},
): Promise<ClaudeCodeSessionList> {
  const ofOther = async (o: OtherAccountConfig): Promise<DescribedAgent[]> => {
    const { agents } = await readClaudeAgents(cli, homeDir(), { envConfigDir: o.configDir });
    return agents.map((a) => ({ ...a, account: { id: o.id, email: o.email } }));
  };
  const [processes, { agents: machine, error }, ...side] = await Promise.all([
    listAllProcesses(),
    readClaudeAgents(cli, homeDir()),
    ...others.filter(mayHaveSessions).map(ofOther),
  ]);
  const agents: DescribedAgent[] = [...machine, ...side.flat()];
  return { sessions: buildSessionInventory({ processes, agents, selfPid }), processes, agentsError: error };
}
