/** Who the live config belongs to: the account of every session without a config folder of its own. */
export interface ConfigOwner {
  /** The active account's id, or "live" when ~/.claude is not logged in as a saved account. */
  readonly id: string;
  readonly email: string | null;
}
