// Claude Code's OAuth credentials file (<config>/.credentials.json → claudeAiOauth). Only facts about
// the token ever leave this module (logged in? which plan?), never the token itself. Moving tokens
// between configs is the token vault's job (it reads and writes these files as opaque JSON).
import crypto from 'node:crypto';
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import { readJsonOrNull } from '../persistence/json-file.ts';

interface OauthCredentials {
  readonly accessToken?: string;
  readonly refreshToken?: string;
  readonly subscriptionType?: string;
  readonly rateLimitTier?: string;
}

export interface CredentialsSummary {
  readonly loggedIn: boolean;
  /** "pro", "max"… as Claude Code stores it; null when absent. */
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
}

const oauthOf = (creds: unknown): OauthCredentials | null => (creds as { claudeAiOauth?: OauthCredentials } | null)?.claudeAiOauth ?? null;

/** True when a parsed .credentials.json holds a Claude OAuth token. */
export function hasOauthToken(creds: unknown): boolean {
  const oauth = oauthOf(creds);
  return Boolean(oauth?.refreshToken || oauth?.accessToken);
}

export function readCredentialsSummary(location: Pick<ClaudeConfigLocation, 'credentialsFile'>): CredentialsSummary {
  const oauth = oauthOf(readJsonOrNull(location.credentialsFile));
  return {
    loggedIn: Boolean(oauth?.refreshToken || oauth?.accessToken),
    subscriptionType: oauth?.subscriptionType ?? null,
    rateLimitTier: oauth?.rateLimitTier ?? null,
  };
}

/**
 * Short, one-way fingerprint of the token in a config (sha256 prefix), or null when logged out.
 * Lets a switch journal record WHERE a token is without ever storing the token.
 */
export function tokenFingerprint(location: Pick<ClaudeConfigLocation, 'credentialsFile'>): string | null {
  const oauth = oauthOf(readJsonOrNull(location.credentialsFile));
  const secret = oauth?.refreshToken || oauth?.accessToken;
  return secret ? crypto.createHash('sha256').update(secret).digest('hex').slice(0, 16) : null;
}
