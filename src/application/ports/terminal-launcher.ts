// Opening a console window that runs Claude Code (always with permission prompts bypassed).
import type { ClaudeConfigTarget } from './claude-cli.ts';

/** run = new session, continue = latest conversation with a reply, login = log the vault in. */
export type TerminalMode = 'run' | 'continue' | 'login';

export interface TerminalTarget extends ClaudeConfigTarget {
  readonly id: string;
  readonly profile: { readonly email?: string | null } | null;
}

export interface TerminalLaunch {
  readonly cwd: string;
  readonly mode: TerminalMode;
  readonly title: string;
}

export interface TerminalLauncher {
  /** Throws WORK_DIR_NOT_FOUND for a missing folder; `cwd` empty = the home folder. */
  launch(target: TerminalTarget, mode: TerminalMode, cwd: string | undefined): TerminalLaunch;
}
