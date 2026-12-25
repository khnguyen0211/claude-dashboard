// Claude Code's own list of running sessions: `claude agents --json` ("Print active sessions
// (interactive and background) as a JSON array and exit", Claude Code 2.1.292 help).
// Each item: { pid, cwd, kind, startedAt, sessionId, name, status }. Read-only, ~0.3s.
// It only knows the sessions of the config folder it runs with (agent-view docs, "Where state is stored"), so accounts in
// terminals of their own (plans/16) are asked one by one.
// Returns [] (with the reason) when the command is missing or fails, so callers can fall back to
// the OS process list.
import type { ClaudeRunTarget } from './claude-cli-env.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';

const TIMEOUT_MS = 15_000;
const LIVE_CONFIG = { envConfigDir: null } as const;

export interface ClaudeAgent {
  readonly pid: number;
  readonly cwd?: string;
  readonly kind?: string;
  readonly startedAt?: string;
  readonly sessionId?: string;
  readonly name?: string;
  readonly status?: string;
}

export interface ClaudeAgentsResult {
  readonly agents: ClaudeAgent[];
  readonly error: string | null;
}

export async function readClaudeAgents(
  cli: Pick<ClaudeCliRunner, 'run'>,
  cwd: string,
  target: ClaudeRunTarget = LIVE_CONFIG,
): Promise<ClaudeAgentsResult> {
  try {
    const { code, stdout } = await cli.run(target, ['agents', '--json'], { timeoutMs: TIMEOUT_MS, cwd, mayRefreshToken: false });
    const parsed: unknown = JSON.parse(stdout);
    if (!Array.isArray(parsed)) return { agents: [], error: 'unexpected output' };
    return {
      agents: parsed.filter((a): a is ClaudeAgent => Number.isInteger((a as ClaudeAgent)?.pid)),
      error: code ? `exit ${code}` : null,
    };
  } catch (err) {
    return {
      agents: [],
      error: err instanceof SyntaxError ? 'claude agents --json failed (not JSON)' : String((err as Error)?.message ?? err),
    };
  }
}
