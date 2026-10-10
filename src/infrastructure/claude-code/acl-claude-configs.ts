// ClaudeConfigs (port) over the anti-corruption layer: layout + credentials facts + cached profile.
import fs from 'node:fs';
import type { ClaudeConfigLocation, ClaudeIdentity } from '../../application/ports/claude-config-location.ts';
import type { ClaudeConfigs, ConfigReport } from '../../application/ports/claude-configs.ts';
import { currentLayout, type ClaudeConfigLayout } from './claude-config-layout.ts';
import { readCredentialsSummary } from './credentials-file.ts';
import { LiveClaudeConfig } from './live-claude-config.ts';
import { readProfile } from './state-file.ts';

export class AclClaudeConfigs implements ClaudeConfigs {
  readonly #layout: () => ClaudeConfigLayout;

  /** `layout` is resolved per call (the home can only change in tests, through CAD_HOME). */
  constructor(layout: () => ClaudeConfigLayout = currentLayout) {
    this.#layout = layout;
  }

  live(): ClaudeConfigLocation {
    return this.#layout().live();
  }

  vault(dir: string): ClaudeConfigLocation {
    return this.#layout().vault(dir);
  }

  defaultVaultDir(accountId: string): string {
    return this.#layout().defaultVaultDir(accountId);
  }

  liveIdentity(): ClaudeIdentity | null {
    return new LiveClaudeConfig(this.#layout()).identity();
  }

  report(location: ClaudeConfigLocation): ConfigReport {
    const creds = readCredentialsSummary(location);
    return {
      loggedIn: creds.loggedIn,
      profile: creds.loggedIn ? readProfile(location) : null,
      subscriptionType: creds.subscriptionType,
      rateLimitTier: creds.rateLimitTier,
      dirExists: fs.existsSync(location.dir),
    };
  }
}
