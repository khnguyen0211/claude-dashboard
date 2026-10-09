// The real Claude Code setup of this machine for the interactive overview diagram:
// accounts → shared ~/.claude (global) → projects. Names/counts/descriptions only.
import type { SetupMapSources } from './setup-map-sources.ts';
import { readAccountScopes, readGlobalScope } from './user-scope-reader.ts';
import { readProjectScopes } from './project-scope-reader.ts';

export function readSetupMap(sources: SetupMapSources, now: () => Date = () => new Date()) {
  return {
    scannedAt: now().toISOString(),
    accounts: readAccountScopes(sources),
    global: readGlobalScope(sources),
    ...readProjectScopes(sources),
  };
}
