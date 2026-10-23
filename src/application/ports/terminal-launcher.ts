// Opening a console window that runs Claude Code (always with permission prompts bypassed).
//   launch: the Accounts page buttons (run / continue / login), unchanged behaviour
//   open:   a project (new conversation with a known id, resume, fork), in the terminal the owner chose
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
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

/**
 * What `claude` opens. Session ids are UUIDs checked by the adapter before they reach a command line. A copy (fork)
 * gets the id made here (`copyId`), so the dashboard knows it before Claude Code writes it.
 */
export type ClaudeSessionSpec =
  | { readonly kind: 'new'; readonly sessionId: string }
  | { readonly kind: 'resume'; readonly sessionId: string }
  | { readonly kind: 'fork'; readonly sessionId: string; readonly copyId: string };

export interface OpenRequest {
  readonly target: TerminalTarget;
  readonly session: ClaudeSessionSpec;
  /** Existing folder (the use case checked it). */
  readonly cwd: string;
  /** Window title text (sanitized by the adapter, never part of the command). */
  readonly title: string;
  readonly terminal: TerminalApp;
}

export interface TerminalLauncher {
  /** Throws WORK_DIR_NOT_FOUND for a missing folder; `cwd` empty = the home folder. */
  launch(target: TerminalTarget, mode: TerminalMode, cwd: string | undefined): TerminalLaunch;
  /** Opens Claude Code for a project; rejects with SESSION_ID_INVALID / WORK_DIR_NOT_FOUND. */
  open(request: OpenRequest): Promise<void>;
}
