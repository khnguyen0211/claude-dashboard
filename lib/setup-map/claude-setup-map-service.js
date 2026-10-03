// Real Claude Code setup on this machine, for the interactive overview diagram:
// accounts → shared ~/.claude (global) → projects. Names/counts/descriptions only.
import { readGlobalScope, readAccountScopes } from './claude-user-scope-reader.js';
import { readProjectScopes } from './claude-project-scope-reader.js';

export function getClaudeSetupMap() {
  return {
    scannedAt: new Date().toISOString(),
    accounts: readAccountScopes(),
    global: readGlobalScope(),
    ...readProjectScopes(),
  };
}
