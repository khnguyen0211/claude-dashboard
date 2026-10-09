// The user's home folder as this app sees it. `CAD_HOME` overrides it, so tests (and a copy of the
// app on another port) run against a temp folder: ~/.claude, ~/.claude.json and every vault
// ~/.claude-<id> are then resolved inside it, never the owner's real ones.
// Read on every call (not cached at import), so a test can set CAD_HOME before using a module.
import os from 'node:os';

export function homeDir(): string {
  return process.env.CAD_HOME || os.homedir();
}

/** True when CAD_HOME points somewhere else than the real home (a test or sandbox run). */
export function isSandboxedHome(): boolean {
  return Boolean(process.env.CAD_HOME) && process.env.CAD_HOME !== os.homedir();
}
