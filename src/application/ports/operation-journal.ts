// A durable note of a multi-file operation in progress, written BEFORE its first change and removed
// once it is complete (or rolled back). If the process dies in between, the next start finds it and
// brings the files back to a consistent state (RecoverPendingSwitch). Holds no secrets.

export interface TokenPlacement {
  readonly accountId: string;
  readonly vaultDir: string;
  /** Fingerprint of the account's token when the operation started. */
  readonly fingerprint: string;
}

export interface SwitchRecord {
  readonly type: 'switch';
  readonly id: string;
  readonly startedAt: string;
  /** The account whose token was live (null when ~/.claude was logged out). */
  readonly from: TokenPlacement | null;
  readonly to: TokenPlacement;
  /** Steps completed so far, in order. */
  readonly steps: readonly string[];
}

export interface OperationJournal {
  begin(record: Omit<SwitchRecord, 'steps'>): void;
  step(id: string, step: string): void;
  /** The operation is over (done or rolled back): forget it. */
  complete(id: string): void;
  pending(): SwitchRecord[];
}
