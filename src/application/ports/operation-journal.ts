// A durable note of a multi-file operation in progress, written BEFORE its first change and removed
// once it is complete (or rolled back). If the process dies in between, the next start finds it and
// brings the files back to a consistent state (each operation type has its own recovery, e.g.
// RecoverPendingSwitch). Holds no secrets. A new kind of saga adds a record type and its recovery;
// the journal itself stays as it is.

/** What every journal entry has; each operation type adds its own facts. */
export interface OperationRecord {
  readonly type: string;
  readonly id: string;
  readonly startedAt: string;
  /** Steps completed so far, in order. */
  readonly steps: readonly string[];
}

export interface TokenPlacement {
  readonly accountId: string;
  readonly vaultDir: string;
  /** Fingerprint of the account's token when the operation started. */
  readonly fingerprint: string;
}

export interface SwitchRecord extends OperationRecord {
  readonly type: 'switch';
  /** The account whose token was live (null when ~/.claude was logged out). */
  readonly from: TokenPlacement | null;
  readonly to: TokenPlacement;
}

export function isSwitchRecord(record: OperationRecord): record is SwitchRecord {
  return record.type === 'switch';
}

export interface OperationJournal {
  begin<R extends OperationRecord>(record: Omit<R, 'steps'>): void;
  step(id: string, step: string): void;
  /** The operation is over (done or rolled back): forget it. */
  complete(id: string): void;
  /** Every unfinished operation, oldest first, whatever its type. */
  pending(): OperationRecord[];
}
