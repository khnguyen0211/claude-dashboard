// What the setup map needs from the rest of the app, passed in by the composition root (so this
// Claude Code reader does not reach into the account registry or project memory modules).
import type { ClaudeConfigLocation } from '../../../application/ports/claude-config-location.ts';

/** A saved account as the setup map shows it (connected at least once). */
export interface SetupMapAccount {
  readonly id: string;
  readonly isActive: boolean;
  /** ~/.claude when active, else the vault. */
  readonly configDir: string;
  readonly vaultDir: string | null;
  readonly stateFile: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
  readonly connected: boolean;
}

/** Project-shared memory facts of one folder (null when it cannot be a project). */
export interface SetupMapMemory {
  readonly root: string;
  readonly shared: boolean;
  readonly sharedDir: string;
  readonly sharedFiles: number;
  readonly accounts: ReadonlyArray<{ readonly id: string; readonly email: string | null; readonly files: number }>;
}

export interface SetupMapSources {
  readonly home: string;
  /** The live config every session uses (global scope + shared ~/.claude.json). */
  readonly live: ClaudeConfigLocation;
  readonly accounts: () => SetupMapAccount[];
  /** Id that owns the live config's per-project trust/MCP (the active account, else "live"). */
  readonly liveOwnerId: () => string;
  readonly projectMemory: (dir: string) => SetupMapMemory | null;
}
