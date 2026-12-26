// Running Claude Code sessions of this machine, as an account switch needs them: list what runs
// (shown to the owner before confirming), then stop exactly those. How processes are found and
// stopped (process tree, ancestors, Windows taskkill) is the adapter's business.

export interface ClaudeSession {
  readonly pid: number;
  /** `claude agents` kind ("interactive", "background"), else CHROME_BRIDGE or "process". */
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
  /**
   * False: a program called like Claude Code that is in no known place and that Claude Code does not report as its own. The
   * owner decides whether a switch closes it (decision 97).
   */
  readonly recognised: boolean;
}

export interface ClaudeSessionList {
  readonly sessions: readonly ClaudeSession[];
  /**
   * Accounts whose sessions could not be asked for (null = the machine's): what runs with them is NOT KNOWN, never "nothing"
   * (rule 13). Their processes are still in `sessions`, without name or account.
   */
  readonly unread: readonly (string | null)[];
}

/** The Claude in Chrome bridge: Chrome starts it again by itself. */
export const CHROME_BRIDGE = 'chrome-bridge';

export interface ClaudeSessionManager {
  list(): Promise<ClaudeSessionList>;
  /** Stops these sessions and what they started, never the calling process; resolves once gone. */
  stop(sessions: readonly ClaudeSession[]): Promise<void>;
}
