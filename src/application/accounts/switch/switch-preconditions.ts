// Before any token moves: the target's vault must hold the target's own token, ~/.claude must be
// readable, and a token in ~/.claude must belong to an account the dashboard knows (otherwise
// parking it would lose it: there is no vault to park it in).
import type { Account } from '../../../domain/account/account.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import type { ClaudeConfigLocation } from '../../ports/claude-config-location.ts';
import type { TokenVault } from '../../ports/token-vault.ts';

export interface SwitchPlan {
  /** The account whose token is live now (null: ~/.claude logged out). */
  readonly current: Account | null;
  /** The target is already the live account: nothing to move. */
  readonly alreadyActive: boolean;
}

export function planSwitch(
  vault: TokenVault,
  target: { account: Account; vault: ClaudeConfigLocation },
  live: ClaudeConfigLocation,
  saved: readonly Account[],
): SwitchPlan {
  const liveOwner = vault.holdsToken(live) ? vault.owner(live) : null;
  if (liveOwner && liveOwner.accountUuid === target.account.accountUuid) return { current: null, alreadyActive: true };

  if (!vault.holdsToken(target.vault))
    throw new DomainError('TARGET_NOT_LOGGED_IN', { email: target.account.label, vaultDir: target.account.vaultDir });
  const vaultOwner = vault.owner(target.vault);
  if (!vaultOwner) throw new DomainError('TARGET_PROFILE_MISSING', { stateFile: target.vault.stateFile });
  if (vaultOwner.accountUuid !== target.account.accountUuid) {
    throw new DomainError('VAULT_HOLDS_OTHER_ACCOUNT', { vaultDir: target.account.vaultDir, email: target.account.label });
  }
  if (!vault.stateReadable(live)) throw new DomainError('LIVE_STATE_INVALID', { file: live.stateFile });

  if (!vault.holdsToken(live)) return { current: null, alreadyActive: false };
  const current = liveOwner ? (saved.find((a) => a.accountUuid === liveOwner.accountUuid) ?? null) : null;
  if (!current) throw new DomainError('UNKNOWN_LIVE_ACCOUNT', { who: liveOwner?.email || 'một account không rõ' });
  return { current, alreadyActive: false };
}
