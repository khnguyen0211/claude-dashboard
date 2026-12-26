// What the project use cases need to know about folders on this machine: whether one is usable, its git
// root and branch, where Claude Code has been opened and when it last wrote a conversation there.
// Implemented over the file system and Claude Code's files (anti-corruption layer).

export interface FolderInfo {
  /** Absolute, normalized folder. */
  readonly path: string;
  /** Windows-style comparison key (case-insensitive, either separator). */
  readonly pathKey: string;
}

export interface GitInfo {
  /** Root of the repository containing the folder, or null. */
  readonly root: string | null;
  /** Current branch (null when detached or not a repository). */
  readonly branch: string | null;
}

export interface ProjectFolders {
  /** Normalizes and checks a folder; throws PROJECT_DIR_* errors (missing, drive root, home, relative). */
  inspect(path: string): FolderInfo;
  /** Comparison key of a path that may no longer exist. */
  keyOf(path: string): string;
  exists(path: string): boolean;
  gitInfo(path: string): GitInfo;
  /** Folders Claude Code has been launched in (from its own state file). */
  launchedFolders(): string[];
  /** ISO time Claude Code last wrote a conversation of exactly this folder; null when none. */
  lastConversationAt(path: string): Promise<string | null>;
}
