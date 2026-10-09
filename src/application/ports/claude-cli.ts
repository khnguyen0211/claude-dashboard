// What the application needs from the Claude Code CLI, without knowing its flags or output formats
// (those live in the anti-corruption layer, src/infrastructure/claude-code).

/** Which Claude config a command runs against: null = the live ~/.claude, else a vault dir. */
export interface ClaudeConfigTarget {
  readonly envConfigDir: string | null;
}

/** Outcome of the tiny prompt that starts an account's usage window. */
export interface UsageWindowStart {
  readonly model: string;
  readonly reply: string;
}

export interface ClaudeCli {
  /** Sends a minimal prompt so the account's session usage window starts now. */
  startUsageWindow(target: ClaudeConfigTarget): Promise<UsageWindowStart>;
  /** Claude Code's own `/usage` text for the account (0 tokens). */
  readUsageText(target: ClaudeConfigTarget): Promise<string>;
  /** `claude auth logout`; resolves with the CLI's message. */
  logout(target: ClaudeConfigTarget): Promise<string>;
}
