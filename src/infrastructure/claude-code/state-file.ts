// Claude Code's state file (~/.claude.json or <vault>/.claude.json): the cached account profile
// (`oauthAccount`), the onboarding flag, per-project trust/MCP, user MCP servers. Field names verified
// against Claude Code 2.1.292–2.1.295 files on this machine.
import fs from 'node:fs';
import type { ClaudeConfigLocation, ClaudeIdentity } from '../../application/ports/claude-config-location.ts';
import { readJsonOrNull, writeJsonAtomic } from '../persistence/json-file.ts';
import type { ClaudeState } from './account-scoped-key-policy.ts';

interface OauthAccount {
  readonly accountUuid?: string;
  readonly emailAddress?: string;
  readonly displayName?: string;
  readonly fullName?: string;
  readonly organizationName?: string;
}

/** Non-secret profile Claude Code caches for the logged-in account. */
export interface ClaudeProfile {
  readonly accountUuid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly organizationName: string | null;
}

type StateLocation = Pick<ClaudeConfigLocation, 'stateFile'>;

/** The whole state object; {} when missing or unreadable (read-only callers). */
export function readState(location: StateLocation): ClaudeState {
  const state = readJsonOrNull(location.stateFile);
  return state && typeof state === 'object' && !Array.isArray(state) ? (state as ClaudeState) : {};
}

export function profileFromState(state: ClaudeState): ClaudeProfile | null {
  const p = state.oauthAccount as OauthAccount | undefined;
  if (!p?.accountUuid) return null;
  return {
    accountUuid: p.accountUuid,
    email: p.emailAddress ?? null,
    displayName: p.displayName ?? p.fullName ?? null,
    organizationName: p.organizationName ?? null,
  };
}

export function readProfile(location: StateLocation): ClaudeProfile | null {
  return fs.existsSync(location.stateFile) ? profileFromState(readState(location)) : null;
}

export function identityOf(profile: ClaudeProfile | null): ClaudeIdentity | null {
  return profile ? { accountUuid: profile.accountUuid, email: profile.email } : null;
}

/**
 * Claude Code shows its first-run onboarding (theme + "Select login method") whenever
 * `hasCompletedOnboarding` is not true, even with valid credentials, and `claude auth login` never
 * sets it. Marks it in a VAULT state file, copying `lastOnboardingVersion` from the live one.
 * @returns true when the file changed.
 */
export function markOnboardingComplete(vault: StateLocation, live: StateLocation): boolean {
  const state = readState(vault);
  if (state.hasCompletedOnboarding === true) return false;
  const reference = readState(live);
  state.hasCompletedOnboarding = true;
  if (reference.lastOnboardingVersion) state.lastOnboardingVersion = reference.lastOnboardingVersion;
  writeJsonAtomic(vault.stateFile, state, { trailingNewline: false });
  return true;
}
