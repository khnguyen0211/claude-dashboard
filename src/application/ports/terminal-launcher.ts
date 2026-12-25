// Opening a console window that runs Claude Code (always with permission prompts bypassed).
//   open:      a folder the owner chose (new conversation, resume, copy, or Claude Code's own list), in the terminal they chose
//   openLogin: an account's vault, only to log it in
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
import type { ClaudeConfigTarget } from './claude-cli.ts';

export interface TerminalTarget extends ClaudeConfigTarget {
  readonly id: string;
  readonly profile: { readonly email?: string | null } | null;
}

/**
 * A conversation known up front. Session ids are UUIDs checked by the adapter before they reach a command line. A copy (fork)
 * gets the id made here (`copyId`), so the dashboard knows it before Claude Code writes it.
 */
export type KnownSessionSpec =
  | { readonly kind: 'new'; readonly sessionId: string }
  | { readonly kind: 'resume'; readonly sessionId: string }
  | { readonly kind: 'fork'; readonly sessionId: string; readonly copyId: string };

/** What `claude` opens; choose = Claude Code shows its own list of the folder's conversations. */
export type ClaudeSessionSpec = KnownSessionSpec | { readonly kind: 'choose' };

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
  /** Opens Claude Code in a folder; rejects with SESSION_ID_INVALID / WORK_DIR_NOT_FOUND. */
  open(request: OpenRequest): Promise<void>;
  /** A window where the owner types /login for this account. */
  openLogin(target: TerminalTarget): void;
}
