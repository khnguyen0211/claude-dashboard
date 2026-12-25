// Makes an account's own config folder usable for real work in a terminal of its own, side by side with the machine's
// account (plans/16 §3.1): the same conversations, memory, skills, instructions, settings and folder trust as ~/.claude,
// while the token, the profile and the running sessions stay the account's own.
import type { ClaudeConfigLocation } from './claude-config-location.ts';

export interface AccountWorkspaces {
  /**
   * Idempotent: called before every launch, changes only what is missing or outdated. Nothing is deleted (what was there
   * is merged or kept under another name) and no token is read or moved. Call it while holding the machine lock.
   * ACCOUNT_WORKSPACE_NOT_READY when a file or folder in the way is in use.
   */
  prepare(vault: ClaudeConfigLocation, accountId: string): void;
}
