// ClaudeSessionManager on the real OS: list = OS processes + `claude agents --json`
// (claude-session-inventory.ts); stop = a termination plan on a FRESH process snapshot (a process
// may have started children since the list) that never stops the calling process (termination-plan.ts). Their
// terminals are given back in a usable state first (restore-console-modes.ts): a killed Claude Code cannot do it.
// Test seam for the `claude-switch` CLI, which tests can only drive as a child process:
// CAD_PROCESS_FIXTURE=<file.json> ({ processes: [...], agents: [...] }) replaces the OS process list,
// and stopping only records the planned steps in <file>.terminated.json. Honoured ONLY together with a
// sandboxed CAD_HOME, so a stray variable can never make a real switch skip closing real sessions.
import fs from 'node:fs';
import type { ClaudeSession, ClaudeSessionList, ClaudeSessionManager } from '../../application/ports/claude-session-manager.ts';
import { listAllProcesses, type ProcessRecord } from '../os/process-list.ts';
import { terminateProcesses } from '../os/process-terminator.ts';
import { restoreConsoleModes } from '../os/restore-console-modes.ts';
import { planTermination, type TerminationStep } from '../os/termination-plan.ts';
import { isSandboxedHome } from '../system/home-dir.ts';
import { ClaudeCliRunner } from './claude-cli-runner.ts';
import { buildSessionInventory, listClaudeCodeSessions, type OtherAccountConfig } from './claude-session-inventory.ts';

export class OsClaudeSessionManager implements ClaudeSessionManager {
  readonly #cli: ClaudeCliRunner;
  readonly #selfPid: number;
  readonly #others: () => readonly OtherAccountConfig[];

  /** `others`: the accounts that may run in terminals of their own (their sessions are named too). */
  constructor({
    cli = new ClaudeCliRunner(),
    selfPid = process.pid,
    others = () => [],
  }: { cli?: ClaudeCliRunner; selfPid?: number; others?: () => readonly OtherAccountConfig[] } = {}) {
    this.#cli = cli;
    this.#others = others;
    this.#selfPid = selfPid;
  }

  async list(): Promise<ClaudeSessionList> {
    const { sessions, unread } = await listClaudeCodeSessions(this.#cli, { selfPid: this.#selfPid, others: this.#others() });
    return { sessions, unread };
  }

  async stop(sessions: readonly ClaudeSession[]): Promise<void> {
    if (!sessions.length) return;
    const processes = await listAllProcesses();
    const steps = planTermination(
      processes,
      sessions.map((s) => s.pid),
      this.#selfPid,
    );
    await restoreConsoleModes(sessions.map((s) => s.pid));
    await terminateProcesses(steps);
  }
}

interface ProcessFixture {
  readonly processes?: ProcessRecord[];
  readonly agents?: [];
}

class FixtureClaudeSessionManager implements ClaudeSessionManager {
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
  }

  async list(): Promise<ClaudeSessionList> {
    const { processes: all = [], agents = [] } = this.#read();
    const closed = new Set(this.#stopped().map((s) => s.pid));
    const processes = all.filter((p) => !closed.has(p.ProcessId));
    return { sessions: buildSessionInventory({ processes, agents, selfPid: process.pid }), unread: [] };
  }

  async stop(sessions: readonly ClaudeSession[]): Promise<void> {
    const steps = planTermination(
      this.#read().processes ?? [],
      sessions.map((s) => s.pid),
      process.pid,
    );
    fs.writeFileSync(this.#out(), JSON.stringify([...this.#stopped(), ...steps]));
  }

  #out(): string {
    return `${this.#file}.terminated.json`;
  }

  #stopped(): TerminationStep[] {
    return fs.existsSync(this.#out()) ? (JSON.parse(fs.readFileSync(this.#out(), 'utf8')) as TerminationStep[]) : [];
  }

  #read(): ProcessFixture {
    return JSON.parse(fs.readFileSync(this.#file, 'utf8')) as ProcessFixture;
  }
}

/** The real OS, or the CLI test fixture (sandbox only). */
export function defaultClaudeSessionManager(
  env: NodeJS.ProcessEnv = process.env,
  cli?: ClaudeCliRunner,
  others?: () => readonly OtherAccountConfig[],
): ClaudeSessionManager {
  const fixture = env.CAD_PROCESS_FIXTURE;
  if (!fixture) return new OsClaudeSessionManager({ ...(cli ? { cli } : {}), ...(others ? { others } : {}) });
  if (!isSandboxedHome()) throw new Error('CAD_PROCESS_FIXTURE requires a sandboxed CAD_HOME');
  return new FixtureClaudeSessionManager(fixture);
}
