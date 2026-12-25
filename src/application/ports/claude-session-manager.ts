// Running Claude Code sessions of this machine, as an account switch needs them: list what runs
// (shown to the owner before confirming), then stop exactly those. How processes are found and
// stopped (process tree, ancestors, Windows taskkill) is the adapter's business.

export interface ClaudeSession {
  readonly pid: number;
  /** `claude agents` kind ("interactive", "background"), else "chrome-bridge" or "process". */
  readonly kind: string;
  readonly name: string | null;
  readonly sessionId: string | null;
  readonly cwd: string | null;
  readonly status: string | null;
  /** Another account than the machine's, in a terminal of its own (plans/16); null = the machine's account, or unknown. */
  readonly account: { readonly id: string; readonly email: string } | null;
  /** The session the calling process (dashboard / CLI) runs inside. */
  readonly isAncestor: boolean;
  readonly commandLine: string;
}

export interface ClaudeSessionManager {
  list(): Promise<ClaudeSession[]>;
  /** Stops these sessions and what they started, never the calling process; resolves once gone. */
  stop(sessions: readonly ClaudeSession[]): Promise<void>;
}
