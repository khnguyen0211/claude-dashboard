// How account repositories store vault folders: "~/.claude-<id>" under the home folder, so the stored
// data does not depend on where the home is (tests and sandboxes use another one through CAD_HOME).
// Implemented by ClaudeConfigLayout (the Claude Code ACL knows the vault naming).

export interface VaultPaths {
  expandHome(p: string): string;
  defaultVaultDir(accountId: string): string;
  /** "~/x" form of a path under home, or the path itself. */
  collapseHome(p: string): string;
}
