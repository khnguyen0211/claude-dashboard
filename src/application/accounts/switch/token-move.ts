// The token move of a switch A (live) -> B, as saga steps (plan 02 §3.6):
//   snapshot  capture every touched file (+ a backup of ~/.claude.json); compensation = restore them all
//   park      A's token + A's account keys -> A's vault
//   bring     B's token + B's account keys -> ~/.claude
//   clear     B's vault token removed (B's token now lives only in ~/.claude)
//   verify    the files on disk show the switch, not just our intentions
// Any failure restores every captured file byte for byte (one compensation covers all writes).
import type { Account } from '../../../domain/account/account.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import type { ClaudeConfigLocation } from '../../ports/claude-config-location.ts';
import type { FilesSnapshot, TokenVault } from '../../ports/token-vault.ts';
import type { SagaStep } from '../../operations/saga-runner.ts';

export interface TokenMoveContext {
  readonly vault: TokenVault;
  readonly live: ClaudeConfigLocation;
  readonly target: { readonly account: Account; readonly vault: ClaudeConfigLocation };
  /** The account whose token is live now, or null when ~/.claude is logged out. */
  readonly current: { readonly account: Account; readonly vault: ClaudeConfigLocation } | null;
  snapshot?: FilesSnapshot;
}

function verify({ vault, live, target, current }: TokenMoveContext): void {
  if (!vault.holdsToken(live) || vault.owner(live)?.accountUuid !== target.account.accountUuid) {
    throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'live-not-target', email: target.account.label });
  }
  if (vault.holdsToken(target.vault))
    throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'target-token-still-in-vault', email: target.account.label });
  if (current && !vault.holdsToken(current.vault)) {
    throw new DomainError('SWITCH_RESULT_MISMATCH', { check: 'current-token-not-parked', email: current.account.label });
  }
}

export const TOKEN_MOVE_STEPS: readonly SagaStep<TokenMoveContext>[] = [
  {
    name: 'snapshot',
    execute(ctx) {
      ctx.vault.backupLiveState();
      ctx.snapshot = ctx.vault.snapshot([ctx.live, ctx.target.vault, ...(ctx.current ? [ctx.current.vault] : [])]);
    },
    compensate: (ctx) => ctx.snapshot?.restore(),
  },
  { name: 'park', execute: (ctx) => (ctx.current ? ctx.vault.parkLiveToken(ctx.current.vault) : undefined) },
  { name: 'bring', execute: (ctx) => ctx.vault.bringToLive(ctx.target.vault) },
  { name: 'clear', execute: (ctx) => ctx.vault.removeToken(ctx.target.vault) },
  { name: 'verify', execute: verify },
];
