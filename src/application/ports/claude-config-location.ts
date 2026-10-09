// Where one Claude Code config lives: the live one every session uses (~/.claude + ~/.claude.json),
// or an account's vault (~/.claude-<id>) that only parks its token while another account is active.
// A value object built by the anti-corruption layer (ClaudeConfigLayout), so no other code needs
// to know Claude Code's file names.
import type { ClaudeConfigTarget } from './claude-cli.ts';

export interface ClaudeConfigLocation extends ClaudeConfigTarget {
  readonly dir: string;
  /** Profile, onboarding flag, per-project trust/MCP (~/.claude.json for the live config). */
  readonly stateFile: string;
  /** OAuth token file. */
  readonly credentialsFile: string;
  /** Session transcripts: <dir>/projects/<slug>/<sessionId>.jsonl */
  readonly projectsDir: string;
}

/** The Claude account a config is logged in as (from Claude Code's cached profile). */
export interface ClaudeIdentity {
  readonly accountUuid: string;
  readonly email: string | null;
}
