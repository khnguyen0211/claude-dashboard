// One-time merge of account folders from before the single-active-account model (conversations,
// prompt history, trust, memory) into ~/.claude. Runs inside a switch, after every Claude Code
// session is stopped: those sessions write the same files, so merging while they run could lose writes.

export interface LegacyVault {
  readonly accountId: string;
  readonly vaultDir: string;
  /** Label for messages (email or id). */
  readonly label: string;
}

export interface LegacyMergeResult {
  readonly accountId: string;
  readonly movedFiles: number;
  readonly historyLines: number;
  /** Files kept as *.from-<id> because both sides had different content. */
  readonly parked: number;
}

export interface LegacyConfigMerge {
  /** Not merged yet AND holds data worth merging (a token-only vault does not count). */
  hasUnmergedData(vaultDir: string): boolean;
  /**
   * Notes that a vault has nothing of its own to merge, before the owner's folders are linked into it: afterwards it would look
   * like one that does. Nothing happens when it does have some.
   */
  settleEmpty(vaultDir: string): void;
  /** Merges every vault not merged yet and marks it, so each is merged at most once. */
  mergePending(vaults: readonly LegacyVault[], log: (line: string) => void): LegacyMergeResult[];
}
