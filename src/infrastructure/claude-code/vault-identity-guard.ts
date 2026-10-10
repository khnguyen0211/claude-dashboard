// Protects a saved account's vault during "Kết nối lại": `claude auth login` writes whatever Claude
// account the user picks in the browser. If it is not the account this vault belongs to, the vault
// is put back exactly as it was (snapshot), so one dashboard entry can never silently become
// another Claude account (two entries with the same uuid would break "which account is active").
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import { FileSnapshot } from '../persistence/file-snapshot.ts';
import { currentLayout } from './claude-config-layout.ts';
import type { VaultProtection } from './claude-login-sessions.ts';
import { readProfile } from './state-file.ts';

export interface ExpectedIdentity {
  readonly accountUuid: string;
  readonly email: string | null;
}

export class VaultIdentityGuard implements VaultProtection {
  readonly #vault: ClaudeConfigLocation;
  readonly #expected: ExpectedIdentity;
  readonly #snapshot: FileSnapshot;

  constructor({ vaultDir, expectedProfile }: { vaultDir: string; expectedProfile: ExpectedIdentity }) {
    this.#vault = currentLayout().vault(vaultDir);
    this.#expected = expectedProfile;
    this.#snapshot = FileSnapshot.capture([this.#vault.credentialsFile, this.#vault.stateFile]);
  }

  /** Guard for a saved account with a known identity; null for drafts (nothing to protect yet). */
  static forAccount(account: { draft: boolean; vaultDir: string; profile: ExpectedIdentity | null }): VaultIdentityGuard | null {
    if (account.draft || !account.profile?.accountUuid) return null;
    return new VaultIdentityGuard({ vaultDir: account.vaultDir, expectedProfile: account.profile });
  }

  /** After login: OK when the vault now holds the expected account; otherwise restores it and says why. */
  verifyOrRestore(): { ok: true } | { ok: false; reason: string } {
    const actual = readProfile(this.#vault);
    if (actual?.accountUuid === this.#expected.accountUuid) return { ok: true };
    this.#snapshot.restore();
    const got = actual?.email || 'một account khác';
    return {
      ok: false,
      reason: `Bạn vừa đăng nhập ${got}, không phải ${this.#expected.email}. Đã huỷ, kho token giữ nguyên như trước. Hãy chọn đúng account.`,
    };
  }
}
