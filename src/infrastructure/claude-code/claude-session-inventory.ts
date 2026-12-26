// Which Claude Code processes an account switch will close, with enough detail to show the user
// first (session name, folder, kind). Two sources, merged by pid:
//   - OS process list: the authority on WHAT runs (catches every Claude Code process, including
//     ones `claude agents` does not list: the Chrome bridge, `claude -p` runs, `claude auth login`)
//   - `claude agents --json`: Claude Code's own description of its sessions (cwd, name, status), asked for ~/.claude and
//     for every other account whose config folder has session files (terminals of their own, plans/16)
import fs from 'node:fs';
import path from 'node:path';
import { CHROME_BRIDGE, type ClaudeSession, type ClaudeSessionList } from '../../application/ports/claude-session-manager.ts';
import { listAllProcesses, type ProcessRecord } from '../os/process-list.ts';
import { ProcessTree } from '../os/process-tree.ts';
import { homeDir } from '../system/home-dir.ts';
import { readClaudeAgents, type ClaudeAgent } from './claude-agents-reader.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';
import { ancestorPids, claudeCodeProcess, isChromeBridge, isQuestionToClaude, runsUnderAnotherName } from './claude-process-detection.ts';

export interface ClaudeCodeSessionList extends ClaudeSessionList {
  /** The process snapshot the sessions come from (the termination plan needs the tree). */
  readonly processes: ProcessRecord[];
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
  } catch (err) {
    return (err as NodeJS.ErrnoException).code !== 'ENOENT'; // no such folder = never used; anything else: ask
  }
}

type DescribedAgent = ClaudeAgent & { readonly account?: ClaudeSession['account'] };

/**
 * Pure merge of the two sources. A process Claude Code itself reports is always one of its sessions, wherever its program is;
 * the known places only add those it does not report (the Chrome bridge, `claude -p`…), but not the helpers a listed one started.
 */
export function buildSessionInventory({
  processes,
  agents,
  selfPid,
}: {
  processes: readonly ProcessRecord[];
  agents: readonly DescribedAgent[];
  selfPid: number;
}): ClaudeSession[] {
  const agentByPid = new Map(agents.map((a) => [a.pid, a]));
  const ancestors = ancestorPids([...processes], selfPid);
  const found = processes
    .map((p) => ({ p, isClaude: agentByPid.has(p.ProcessId) ? ('yes' as const) : claudeCodeProcess(p) }))
    .filter(({ p, isClaude }) => p.ProcessId !== selfPid && isClaude !== 'no' && !isQuestionToClaude(p));
  const pids = new Set(found.map(({ p }) => p.ProcessId));
  const tree = new ProcessTree(processes);
  const isHelper = (p: ProcessRecord) =>
    !agentByPid.has(p.ProcessId) && runsUnderAnotherName(p) && pids.has(tree.parentOf(p.ProcessId) ?? 0);
  return found
    .filter(({ p }) => !isHelper(p))
    .map(({ p, isClaude }) => {
      const agent = agentByPid.get(p.ProcessId);
      return {
        pid: p.ProcessId,
        kind: agent?.kind || (isChromeBridge(p) ? CHROME_BRIDGE : 'process'),
        name: agent?.name ?? null,
        sessionId: agent?.sessionId ?? null,
        cwd: agent?.cwd ?? null,
        status: agent?.status ?? null,
        account: agent?.account ?? null,
        isAncestor: ancestors.has(p.ProcessId),
        // An unknown program is told by where it is: its command line may be only "claude"
        commandLine: String((isClaude === 'unknown' ? p.ExecutablePath || p.CommandLine : p.CommandLine || p.ExecutablePath) || p.Name),
        recognised: isClaude === 'yes',
      };
    })
    .sort((a, b) => a.pid - b.pid);
}

/** Live inventory of this machine. */
export async function listClaudeCodeSessions(
  cli: ClaudeCliRunner,
  { selfPid = process.pid, others = [] }: { selfPid?: number; others?: readonly OtherAccountConfig[] } = {},
): Promise<ClaudeCodeSessionList> {
  const ask = async (o: OtherAccountConfig | null) => {
    const { agents, error } = await readClaudeAgents(cli, homeDir(), { envConfigDir: o?.configDir ?? null });
    const described: DescribedAgent[] = o ? agents.map((a) => ({ ...a, account: { id: o.id, email: o.email } })) : agents;
    return { id: o?.id ?? null, described, read: error === null };
  };
  const [processes, ...answers] = await Promise.all([listAllProcesses(), ...[null, ...others.filter(mayHaveSessions)].map(ask)]);
  return {
    sessions: buildSessionInventory({ processes, agents: answers.flatMap((a) => a.described), selfPid }),
    unread: answers.filter((a) => !a.read).map((a) => a.id),
    processes,
  };
}
