// The ONE live Claude Code config every session on this machine uses (~/.claude + ~/.claude.json,
// CLAUDE_CONFIG_DIR unset everywhere). Which account is active is not stored anywhere by the
// dashboard: it is whoever is logged in here. Read on every call (~1 ms for a 150 KB state file,
// measured 10/10/2026), so the answer is never stale and there is no cache to invalidate.
import type { ClaudeConfigLocation, ClaudeIdentity } from '../../application/ports/claude-config-location.ts';
import type { ClaudeConfigLayout } from './claude-config-layout.ts';
import { readCredentialsSummary } from './credentials-file.ts';
import { identityOf, readProfile } from './state-file.ts';

export class LiveClaudeConfig {
  readonly #layout: ClaudeConfigLayout;

  constructor(layout: ClaudeConfigLayout) {
    this.#layout = layout;
  }

  location(): ClaudeConfigLocation {
    return this.#layout.live();
  }

  /** Account logged in to the live config, or null when logged out / profile unknown. */
  identity(): ClaudeIdentity | null {
    const live = this.location();
    return readCredentialsSummary(live).loggedIn ? identityOf(readProfile(live)) : null;
  }
}
