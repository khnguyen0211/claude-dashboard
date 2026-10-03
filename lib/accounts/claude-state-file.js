// Reads an account's Claude Code state file (~/.claude.json or <configDir>/.claude.json):
// OAuth profile, per-project trust/MCP, user-scope MCP servers. Read-only, never throws.
import fs from 'node:fs';

export function readClaudeState(account) {
  const file = account.stateFiles.find((f) => fs.existsSync(f));
  try {
    return file ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  } catch {
    return {};
  }
}
