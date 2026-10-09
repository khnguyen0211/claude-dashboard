// Reads an account's Claude Code state file (~/.claude.json or <configDir>/.claude.json):
// OAuth profile, per-project trust/MCP, user-scope MCP servers. Read-only, never throws.
import fs from 'node:fs';
import { readJsonOrNull } from '../../src/infrastructure/persistence/json-file.ts';

export function readClaudeState(account) {
  const file = account.stateFiles.find((f) => fs.existsSync(f));
  return (file && readJsonOrNull(file)) || {};
}
