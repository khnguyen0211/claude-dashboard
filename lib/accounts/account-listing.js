// What the dashboard shows and saves about accounts (moved out of the HTTP routes; becomes the
// ListAccounts / CommitDraft use cases in Phase 4).
import { getAccounts, saveProfile } from './account-registry.js';
import { readAccountStatus } from './account-status-reader.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

/** Non-secret profile fields worth remembering once an account has connected. */
function snapshotOf(s) {
  const { accountUuid, email, displayName, organizationName, subscriptionType, rateLimitTier } = s;
  return { accountUuid, email, displayName, organizationName, subscriptionType, rateLimitTier };
}

/**
 * Saved accounts that have connected to Claude at least once, the active one first, each with its
 * last "Bắt đầu phiên" (`activations`: ActivationRepository; omitted = not needed by the caller).
 * Also refreshes each stored snapshot from the live profile (plan upgrades, name changes…).
 * @param {{ get(accountId: string): object | null } | null} [activations]
 */
export function listConnectedAccounts(activations = null) {
  const out = [];
  for (const account of getAccounts().filter((a) => !a.draft)) {
    const s = readAccountStatus(account);
    if (!s.everConnected) continue; // never connected -> not shown
    if (s.connected && JSON.stringify(snapshotOf(s)) !== JSON.stringify(account.profile)) {
      saveProfile(account.id, snapshotOf(s));
    }
    out.push({ ...s, lastActivation: activations?.get(account.id) ?? null });
  }
  return out.sort((a, b) => Number(b.isActive) - Number(a.isActive));
}

/** Save a draft only when it is logged in with a Claude account not already in the dashboard. */
export function commitDraft(account) {
  if (!account.draft) throw new DomainError('ACCOUNT_ALREADY_SAVED');
  const s = readAccountStatus(account);
  if (!s.connected) throw new DomainError('DRAFT_NOT_CONNECTED');
  const dup = listConnectedAccounts().find((x) => x.accountUuid === s.accountUuid);
  if (dup) throw new DomainError('DUPLICATE_ACCOUNT', { email: s.email });
  return readAccountStatus(saveProfile(account.id, snapshotOf(s), { commit: true }));
}
