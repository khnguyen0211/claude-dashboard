// Claude Code's own list of running sessions: `claude agents --json` ("Print active sessions
// (interactive and background) as a JSON array and exit", Claude Code 2.1.292 help).
// Each item: { pid, cwd, kind, startedAt, sessionId, name, status }. Read-only, ~0.3s.
// Returns [] (with the reason) when the command is missing or fails, so callers can fall back
// to the OS process list.
import { spawn } from 'node:child_process';
import { claudeEnvFor } from './claude-cli-env.js';
import { killProcessTree } from '../../src/infrastructure/os/kill-process-tree.ts';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';

const TIMEOUT_MS = 15_000;

/** @returns {Promise<{ agents: object[], error: string | null }>} */
export function readClaudeAgents() {
  return new Promise((resolve) => {
    // Fixed args; shell because `claude` is a .cmd shim on Windows. Live config (CLAUDE_CONFIG_DIR unset).
    const proc = spawn('claude', ['agents', '--json'], {
      env: claudeEnvFor({ envConfigDir: null }), cwd: homeDir(), shell: true, windowsHide: true,
    });
    let out = '';
    const done = (agents, error) => {
      clearTimeout(timer);
      resolve({ agents, error });
    };
    const timer = setTimeout(() => {
      killProcessTree(proc);
      done([], 'claude agents --json timed out');
    }, TIMEOUT_MS);
    proc.stdout.on('data', (c) => { out += c; });
    proc.on('error', (err) => done([], err.message));
    proc.on('close', (code) => {
      try {
        const parsed = JSON.parse(out);
        done(Array.isArray(parsed) ? parsed : [], Array.isArray(parsed) ? null : 'unexpected output');
      } catch {
        done([], `claude agents --json failed (exit ${code})`);
      }
    });
  });
}
