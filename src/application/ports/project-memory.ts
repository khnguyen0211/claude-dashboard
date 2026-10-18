// Project-shared auto memory: every account uses <project>/.claude/memory for a project, through
// Claude Code's own `autoMemoryDirectory` setting in the project's .claude/settings.local.json.

/** Who the live config belongs to (single-active-account model: one config for every session). */
export interface ConfigOwner {
  /** The active account's id, or "live" when ~/.claude is not logged in as a saved account. */
  readonly id: string;
  readonly email: string | null;
}

export interface ProjectMemoryOwnerView extends ConfigOwner {
  /** The live config trusts the folder (Claude Code applies project settings only then). */
  readonly trusted: boolean;
  /** Memory Claude Code kept for this project inside ~/.claude (before sharing), if any. */
  readonly privateMemoryDir: string | null;
  readonly privateMemoryFiles: number;
}

export interface ProjectMemoryStatus {
  /** Short stable id of the project root (binds a passkey step-up to one project). */
  readonly id: string;
  readonly root: string;
  readonly isGitRepo: boolean;
  readonly enabled: boolean;
  /** The setting points somewhere else (left untouched). */
  readonly otherDirConfigured: string | null;
  readonly sharedMemoryDir: string;
  readonly sharedMemoryFiles: number;
  readonly settingsFile: string;
  readonly accounts: readonly ProjectMemoryOwnerView[];
}

/** What turning shared memory on merged into <project>/.claude/memory from the account's private memory. */
export interface ProjectMemoryMerge {
  readonly copied: readonly string[];
  readonly skippedIdentical: readonly string[];
  /** Same name, different content: both kept (*.from-<account>.md), for the owner to review. */
  readonly keptBoth: readonly string[];
  readonly indexLinesAdded: number;
}

/** Result of turning shared memory on: the new status plus what was merged. */
export interface ProjectMemoryEnabled extends ProjectMemoryStatus {
  readonly merge: ProjectMemoryMerge;
  readonly gitExcludeUpdated: boolean;
}

export interface ProjectMemoryFiles {
  /** Project root of a folder (git root or the folder); throws PROJECT_* errors for unusable folders. */
  locate(dir: string): string;
  status(root: string, owner: ConfigOwner): ProjectMemoryStatus;
  /** Merges private memory into the shared folder, sets the setting, keeps it out of git. */
  enable(root: string, owner: ConfigOwner): Pick<ProjectMemoryEnabled, 'merge' | 'gitExcludeUpdated'>;
  /** Removes only the setting; memory files stay. */
  disable(root: string): void;
  /** Folders Claude Code has been launched in (from the live config). */
  launchedFolders(): string[];
}

/** Projects enabled from the dashboard (so folders Claude Code never opened are still listed). */
export interface ProjectRegistry {
  list(): string[];
  add(root: string): void;
  remove(root: string): void;
}
