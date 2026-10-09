// Removing a saved account (moved out of the HTTP routes; becomes the RemoveAccount use case in
// Phase 4). The caller has already verified the passkey step-up `delete:<id>`.
import { removeAccount } from './account-registry.js';
import { deleteSecondaryConfigDir } from './account-config-dir-cleanup.js';
import { readAccountStatus } from './account-status-reader.js';
import { mergeLegacyAccountData } from './account-switch-service.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

/** Refused for the active account (its token is THE token of the machine). */
export function assertRemovable(account) {
  if (account.isActive) throw new DomainError('ACTIVE_ACCOUNT_CANNOT_BE_REMOVED');
}

/**
 * Unregisters `account`; with `deleteDir` also logs it out (best effort) and deletes its vault.
 * @param {{ deleteDir: boolean, logins: { cancel(id: string): void, logout(account: object): Promise<string> },
 *   activations: { forget(id: string): void } }} options
 * @returns {Promise<{ ok: true, deletedDir: boolean }>}
 */
export async function removeSavedAccount(account, { deleteDir, logins, activations }) {
  assertRemovable(account);
  logins.cancel(account.id);
  if (deleteDir && readAccountStatus(account).loggedIn) await logins.logout(account).catch(() => {}); // best effort
  // An old per-account dir may still hold conversations: keep them in ~/.claude (before unregistering)
  if (deleteDir) mergeLegacyAccountData();
  removeAccount(account.id);
  activations.forget(account.id);
  if (deleteDir) deleteSecondaryConfigDir(account.vaultDir);
  return { ok: true, deletedDir: deleteDir };
}
