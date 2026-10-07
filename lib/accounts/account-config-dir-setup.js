// Creates a new account's vault dir (~/.claude-acc-N) before `claude auth login` writes its token
// there. Single-active-account model: the vault only parks the token + profile while the account
// is not active, so it needs no skills/hooks/settings — every session uses ~/.claude.
// Returns a human-readable log of what was done (useful for debugging).
import fs from 'node:fs';

export function setupSecondaryConfigDir(account) {
  if (account.isActive) throw new Error('Account đang dùng nằm ở ~/.claude, không cần tạo thư mục.');
  fs.mkdirSync(account.vaultDir, { recursive: true });
  return [`dir   ${account.vaultDir}`];
}
