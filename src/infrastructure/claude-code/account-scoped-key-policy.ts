// Which ~/.claude.json keys belong to the logged-in account (B5). The list is DATA
// (account-scoped-state-keys.json, with the date and Claude Code version it was checked against),
// not code: Claude Code adds keys without documenting them, so the doctor command reports keys that
// look account-related but are not classified, for the owner to decide.
import fs from 'node:fs';

interface KeyPolicyData {
  readonly checkedAt: string;
  readonly claudeCodeVersion: string;
  readonly keys: readonly string[];
  readonly candidatePattern: string;
  readonly knownShared: readonly string[];
}

export type ClaudeState = Record<string, unknown>;

export class AccountScopedKeyPolicy {
  readonly checkedAt: string;
  readonly claudeCodeVersion: string;
  readonly keys: readonly string[];
  readonly #candidate: RegExp;
  readonly #classified: ReadonlySet<string>;

  constructor(data: KeyPolicyData) {
    this.checkedAt = data.checkedAt;
    this.claudeCodeVersion = data.claudeCodeVersion;
    this.keys = data.keys;
    this.#candidate = new RegExp(data.candidatePattern, 'i');
    this.#classified = new Set([...data.keys, ...data.knownShared]);
  }

  static load(file: URL = new URL('./account-scoped-state-keys.json', import.meta.url)): AccountScopedKeyPolicy {
    return new AccountScopedKeyPolicy(JSON.parse(fs.readFileSync(file, 'utf8')) as KeyPolicyData);
  }

  /** Copies the account's keys from `from` onto `to` (absent in `from` = removed from `to`); returns `to`. */
  carry(from: ClaudeState, to: ClaudeState): ClaudeState {
    for (const key of this.keys) {
      if (key in from) to[key] = from[key];
      else delete to[key];
    }
    return to;
  }

  /** Keys of a state file that look account-related but are in neither list (sorted). */
  unclassifiedCandidates(state: ClaudeState): string[] {
    return Object.keys(state)
      .filter((key) => !this.#classified.has(key) && this.#candidate.test(key))
      .sort();
  }
}
