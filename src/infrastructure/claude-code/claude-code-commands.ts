// The ClaudeCli port implemented with the real CLI: the only place that knows which flags each
// command needs (verified against `claude --help`, Claude Code 2.1.292–2.1.295).
import os from 'node:os';
import type { ClaudeCli, ClaudeConfigTarget, UsageWindowStart } from '../../application/ports/claude-cli.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';

const USAGE_WINDOW_TIMEOUT_MS = 90_000;
const USAGE_TEXT_TIMEOUT_MS = 30_000;

// As cheap and side-effect free as possible: Haiku, no tools/MCP/skills/user settings, no saved
// transcript (so `claude --resume` / claude-switch never pick it up).
const USAGE_WINDOW_ARGS = [
  '-p',
  'Hi',
  '--model',
  'haiku',
  '--no-session-persistence',
  '--tools',
  '',
  '--strict-mcp-config',
  '--disable-slash-commands',
  '--setting-sources',
  '',
];
// `/usage` is a local command (0 tokens). No --disable-slash-commands: /usage is one.
const USAGE_TEXT_ARGS = ['-p', '/usage', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', ''];

/** The part of the login runner these commands use. */
export interface LogoutRunner {
  logout(target: ClaudeConfigTarget): Promise<string>;
}

export class ClaudeCodeCommands implements ClaudeCli {
  readonly #cli: ClaudeCliRunner;
  readonly #logins: LogoutRunner;
  readonly #workDir: string;

  /** `workDir`: where -p runs happen; the OS temp dir has no project CLAUDE.md to load. */
  constructor({ cli, logins, workDir = os.tmpdir() }: { cli: ClaudeCliRunner; logins: LogoutRunner; workDir?: string }) {
    this.#cli = cli;
    this.#logins = logins;
    this.#workDir = workDir;
  }

  async startUsageWindow(target: ClaudeConfigTarget): Promise<UsageWindowStart> {
    const result = await this.#cli.print(target, USAGE_WINDOW_ARGS, { timeoutMs: USAGE_WINDOW_TIMEOUT_MS, cwd: this.#workDir });
    return {
      model: Object.keys(result.modelUsage ?? {})[0] ?? 'haiku',
      reply: String(result.result ?? '').slice(0, 200),
    };
  }

  async readUsageText(target: ClaudeConfigTarget): Promise<string> {
    const result = await this.#cli.print(target, USAGE_TEXT_ARGS, { timeoutMs: USAGE_TEXT_TIMEOUT_MS, cwd: this.#workDir });
    return String(result.result ?? '').trim();
  }

  logout(target: ClaudeConfigTarget): Promise<string> {
    return this.#logins.logout(target);
  }
}
