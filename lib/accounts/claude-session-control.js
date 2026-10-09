// How an account switch lists and closes Claude Code processes. Default: the real OS (see
// claude-session-inventory.js + claude-code-process-control.js).
// Test seam for the `claude-switch` CLI, which tests can only drive as a child process:
// CAD_PROCESS_FIXTURE=<file.json> ({ processes: [...], agents: [...] }) replaces the OS process list,
// and "closing" only records the planned steps in <file>.terminated.json. Honoured ONLY together with a
// sandboxed CAD_HOME, so a stray variable can never make a real switch skip closing real sessions.
import fs from 'node:fs';
import { listClaudeCodeSessions, buildSessionInventory } from './claude-session-inventory.js';
import { terminateProcesses } from '../../src/infrastructure/os/process-terminator.ts';
import { isSandboxedHome } from '../../src/infrastructure/system/home-dir.ts';

/**
 * @typedef {object} ClaudeSessionControl
 * @property {() => Promise<{ sessions: any[], processes: any[], agentsError: string | null }>} list running Claude Code processes
 * @property {(steps: { pid: number, tree: boolean }[]) => Promise<void>} terminate executes a termination plan
 */

function fixtureControl(file) {
  return {
    async list({ selfPid = process.pid } = {}) {
      const { processes = [], agents = [] } = JSON.parse(fs.readFileSync(file, 'utf8'));
      return { sessions: buildSessionInventory({ processes, agents, selfPid }), processes, agentsError: null };
    },
    async terminate(steps) {
      const out = `${file}.terminated.json`;
      const done = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : [];
      fs.writeFileSync(out, JSON.stringify([...done, ...steps]));
    },
  };
}

/**
 * `{ list, terminate }` used by account-switch-service unless a caller injects its own.
 * @returns {ClaudeSessionControl}
 */
export function defaultClaudeSessionControl(env = process.env) {
  const fixture = env.CAD_PROCESS_FIXTURE;
  if (!fixture) return { list: listClaudeCodeSessions, terminate: terminateProcesses };
  if (!isSandboxedHome()) throw new Error('CAD_PROCESS_FIXTURE requires a sandboxed CAD_HOME');
  return fixtureControl(fixture);
}
