// Last successful "Bắt đầu phiên" of each account: a fact the dashboard records itself.
// Nothing is inferred from it (no reset time: see README "Độ chính xác dữ liệu").

export interface Activation {
  /** ISO time the usage window was started. */
  readonly at: string;
  readonly model: string;
  readonly reply: string;
}

export interface ActivationRepository {
  get(accountId: string): Activation | null;
  record(accountId: string, activation: Activation): void;
  /** Drop the record of a removed account (its id may be reused later). */
  forget(accountId: string): void;
}
