// Creates a new account's vault dir (~/.claude-acc-N) before `claude auth login` writes its token
// there. Single-active-account model: the vault only parks the token + profile while the account
// is not active, so it needs no skills/hooks/settings — every session uses ~/.claude.
// Returns a human-readable log of what was done (useful for debugging).
import fs from 'node:fs';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

export function setupSecondaryConfigDir(account) {
  if (account.isActive) throw new DomainError('ACTIVE_ACCOUNT_HAS_NO_VAULT');
  fs.mkdirSync(account.vaultDir, { recursive: true });
  return [`dir   ${account.vaultDir}`];
}
