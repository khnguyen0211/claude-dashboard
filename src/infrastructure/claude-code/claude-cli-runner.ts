// The ONE way this app starts the `claude` CLI (merges the former print runner, login manager and
// agents reader spawns):
//   - the account's env (claudeEnvFor) and, for every `-p` run, --dangerously-skip-permissions
//   - no shell: the program found on PATH is started directly (claude-executable.ts)
//   - `beforeTokenUse` runs synchronously right before any spawn that may refresh a token, so a
//     switch in progress can refuse it (B1)
//   - timeouts stop the whole process tree
import { spawn, type ChildProcess } from 'node:child_process';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { killProcessTree } from '../os/kill-process-tree.ts';
import { claudeEnvFor, pathOf, type ClaudeRunTarget } from './claude-cli-env.ts';
import { findClaudeExecutable, type ClaudeExecutable } from './claude-executable.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.ts';

/** Characters cmd.exe would interpret even inside quotes, or that break quoting. */
const CMD_UNSAFE = /["%^&|<>!\r\n]/;
const MAX_DETAIL_CHARS = 300;
const MAX_STDERR_CHARS = 2000;

export interface ClaudeSpawnOptions {
  readonly cwd?: string;
  /** False only for read-only commands (`--version`, `agents --json`); default true. */
  readonly mayRefreshToken?: boolean;
}

export interface ClaudeRunOptions extends ClaudeSpawnOptions {
  readonly timeoutMs: number;
}

export interface ClaudeRunResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** The JSON object `claude -p … --output-format json` prints (fields this app reads). */
export interface ClaudePrintResult {
  readonly is_error?: boolean;
  readonly result?: unknown;
  readonly subtype?: string;
  readonly modelUsage?: Record<string, unknown>;
}

export interface ClaudeCliRunnerOptions {
  /** Throws to refuse a token-using run (e.g. SWITCH_IN_PROGRESS). */
  readonly beforeTokenUse?: () => void;
  readonly baseEnv?: () => NodeJS.ProcessEnv;
  readonly findExecutable?: (pathValue: string) => ClaudeExecutable | null;
}

function quoteForCmd(arg: string): string {
  if (CMD_UNSAFE.test(arg)) throw new Error(`claude argument not allowed through cmd.exe: ${JSON.stringify(arg)}`);
  return arg === '' || /\s/.test(arg) ? `"${arg}"` : arg;
}

export class ClaudeCliRunner {
  readonly #beforeTokenUse: () => void;
  readonly #baseEnv: () => NodeJS.ProcessEnv;
  readonly #findExecutable: (pathValue: string) => ClaudeExecutable | null;

  constructor({
    beforeTokenUse = () => {},
    baseEnv = () => process.env,
    findExecutable = findClaudeExecutable,
  }: ClaudeCliRunnerOptions = {}) {
    this.#beforeTokenUse = beforeTokenUse;
    this.#baseEnv = baseEnv;
    this.#findExecutable = findExecutable;
  }

  /** Throws when a run that may refresh a token is not allowed now (e.g. SWITCH_IN_PROGRESS). */
  assertTokenUseAllowed(): void {
    this.#beforeTokenUse();
  }

  /** Starts `claude` (stdio piped) for long-running commands such as `auth login`. */
  spawn(target: ClaudeRunTarget, args: readonly string[], { cwd, mayRefreshToken = true }: ClaudeSpawnOptions = {}): ChildProcess {
    if (mayRefreshToken) this.assertTokenUseAllowed();
    const env = claudeEnvFor(target, this.#baseEnv());
    const executable = this.#findExecutable(pathOf(env));
    if (!executable) throw new DomainError('CLAUDE_NOT_FOUND');
    const options = { env, cwd, windowsHide: true, stdio: 'pipe' as const };
    if (executable.kind === 'exe') return spawn(executable.file, args, options);
    const line = [executable.file, ...args].map(quoteForCmd).join(' ');
    return spawn('cmd.exe', ['/d', '/s', '/c', `"${line}"`], { ...options, windowsVerbatimArguments: true });
  }

  /** Runs to completion and collects the output; CLAUDE_TIMEOUT stops the whole tree. */
  run(target: ClaudeRunTarget, args: readonly string[], { timeoutMs, ...spawnOptions }: ClaudeRunOptions): Promise<ClaudeRunResult> {
    return new Promise((resolve, reject) => {
      const proc = this.spawn(target, args, spawnOptions); // a refusal throws inside the executor: rejects
      let stdout = '';
      let stderr = '';
      proc.stdin?.end();
      // setEncoding: a character may be cut between two pieces
      proc.stdout?.setEncoding('utf8').on('data', (text: string) => (stdout += text));
      proc.stderr?.setEncoding('utf8').on('data', (text: string) => (stderr = (stderr + text).slice(-MAX_STDERR_CHARS)));
      const timer = setTimeout(() => {
        killProcessTree(proc);
        reject(new DomainError('CLAUDE_TIMEOUT', { seconds: Math.round(timeoutMs / 1000) }));
      }, timeoutMs);
      proc.on('error', (err) => {
        clearTimeout(timer);
        reject(new DomainError('CLAUDE_FAILED', { detail: err.message }, { cause: err }));
      });
      proc.on('close', (code) => {
        clearTimeout(timer);
        resolve({ code, stdout, stderr });
      });
    });
  }

  /** One `claude -p … --output-format json` run; CLAUDE_FAILED with Claude's own message on error. */
  async print(
    target: ClaudeRunTarget,
    args: readonly string[],
    { timeoutMs, cwd }: { timeoutMs: number; cwd?: string },
  ): Promise<ClaudePrintResult> {
    const { stdout, stderr } = await this.run(target, [...args, SKIP_PERMISSIONS_FLAG, '--output-format', 'json'], {
      timeoutMs,
      ...(cwd ? { cwd } : {}),
    });
    let result: ClaudePrintResult;
    try {
      result = JSON.parse(stdout.trim().split('\n').pop() ?? '') as ClaudePrintResult;
    } catch {
      throw new DomainError('CLAUDE_FAILED', { detail: (stderr || stdout).trim().slice(0, MAX_DETAIL_CHARS) });
    }
    if (result.is_error) {
      throw new DomainError('CLAUDE_FAILED', {
        detail: String(result.result || result.subtype || '').slice(0, MAX_DETAIL_CHARS),
      });
    }
    return result;
  }
}
