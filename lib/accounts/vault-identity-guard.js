// Protects a saved account's vault during "Kết nối lại": `claude auth login` writes whatever Claude
// account the user picks in the browser. If it is not the account this vault belongs to, the vault
// is put back exactly as it was (snapshot), so one dashboard entry can never silently become
// another Claude account (two entries with the same uuid would break "which account is active").
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { readProfile } from '../../src/infrastructure/claude-code/state-file.ts';
import { FileSnapshot } from '../../src/infrastructure/persistence/file-snapshot.ts';

export class VaultIdentityGuard {
  #vault;
  #expected;
  #snapshot;

  constructor({ vaultDir, expectedProfile }) {
    const vault = currentLayout().vault(vaultDir);
    this.#vault = vault;
    this.#expected = expectedProfile;
    this.#snapshot = FileSnapshot.capture([vault.credentialsFile, vault.stateFile]);
  }

  /** Guard for a saved account with a known identity; null for drafts (nothing to protect yet). */
  static forAccount(account) {
    if (account.draft || !account.profile?.accountUuid) return null;
    return new VaultIdentityGuard({ vaultDir: account.vaultDir, expectedProfile: account.profile });
  }

  /**
   * After login: OK when the vault now holds the expected account. Otherwise restores the
   * snapshot and returns a user-facing (Vietnamese) reason.
   * @returns {{ ok: true } | { ok: false, reason: string }}
   */
  verifyOrRestore() {
    const actual = readProfile(this.#vault);
    if (actual?.accountUuid === this.#expected.accountUuid) return { ok: true };
    this.#snapshot.restore();
    const got = actual?.email || 'một account khác';
    return { ok: false, reason: `Bạn vừa đăng nhập ${got}, không phải ${this.#expected.email}. Đã huỷ, kho token giữ nguyên như trước. Hãy chọn đúng account.` };
  }
}
