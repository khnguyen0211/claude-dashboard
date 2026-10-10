// Accounts together with what Claude Code's files say about them right now: the computed state, the
// actions it allows, and the view the API returns (same fields the dashboard used before, plus
// `state` and `allowedActions`). Never a token.
import type { Account, ProfileSnapshot } from '../../domain/account/account.ts';
import { allowedActions, type AccountAction } from '../../domain/account/account-policy.ts';
import { deriveAccountState, type AccountState } from '../../domain/account/account-state.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { Activation, ActivationRepository } from '../ports/activation-repository.ts';
import type { ClaudeConfigLocation } from '../ports/claude-config-location.ts';
import type { ClaudeConfigs, ConfigReport } from '../ports/claude-configs.ts';

export interface AccountEntry {
  readonly account: Account;
  readonly state: AccountState;
  /** The config the account uses now: ~/.claude when active, else its vault. */
  readonly location: ClaudeConfigLocation;
  readonly report: ConfigReport;
}

export interface AccountView {
  readonly id: string;
  readonly state: AccountState;
  readonly allowedActions: readonly AccountAction[];
  readonly isActive: boolean;
  readonly configDir: string;
  readonly vaultDir: string;
  readonly configDirExists: boolean;
  readonly loggedIn: boolean;
  /** Logged in as THIS account with a known profile (true for a draft right after its login). */
  readonly connected: boolean;
  readonly identityMismatch: boolean;
  /** Has a known Claude identity (now or before). */
  readonly everConnected: boolean;
  readonly accountUuid: string | null;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly organizationName: string | null;
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
  readonly lastActivation: Activation | null;
}

export class AccountReader {
  readonly #accounts: AccountRepository;
  readonly #configs: ClaudeConfigs;
  readonly #activations: ActivationRepository;

  constructor({
    accounts,
    configs,
    activations,
  }: {
    accounts: AccountRepository;
    configs: ClaudeConfigs;
    activations: ActivationRepository;
  }) {
    this.#accounts = accounts;
    this.#configs = configs;
    this.#activations = activations;
  }

  /** Every account (drafts included) with its current facts. */
  entries(): AccountEntry[] {
    const liveUuid = this.#configs.liveIdentity()?.accountUuid ?? null;
    return this.#accounts.findAll().map((account) => this.#entry(account, liveUuid));
  }

  /** One account; ACCOUNT_NOT_FOUND when unknown. */
  entry(id: string): AccountEntry {
    const account = this.#accounts.findById(id);
    if (!account) throw new DomainError('ACCOUNT_NOT_FOUND');
    return this.#entry(account, this.#configs.liveIdentity()?.accountUuid ?? null);
  }

  view({ account, state, location, report }: AccountEntry): AccountView {
    const live = report.profile;
    const identityMismatch = state === 'mismatch';
    const snapshot = account.profile;
    const profile = identityMismatch ? snapshot : (live ?? snapshot); // the live profile wins when there is one
    const own = identityMismatch ? null : report; // plan fields of another account must not leak in
    return {
      id: account.id,
      state,
      allowedActions: allowedActions(state),
      isActive: state === 'active',
      configDir: location.dir,
      vaultDir: account.vaultDir,
      configDirExists: report.dirExists,
      loggedIn: report.loggedIn,
      connected: Boolean(report.loggedIn && live && !identityMismatch),
      identityMismatch,
      everConnected: Boolean(profile),
      accountUuid: profile?.accountUuid ?? null,
      email: profile?.email ?? null,
      displayName: profile?.displayName ?? null,
      organizationName: profile?.organizationName ?? null,
      subscriptionType: own?.subscriptionType ?? snapshot?.subscriptionType ?? null,
      rateLimitTier: own?.rateLimitTier ?? snapshot?.rateLimitTier ?? null,
      lastActivation: this.#activations.get(account.id),
    };
  }

  #entry(account: Account, liveUuid: string | null): AccountEntry {
    const isActive = !account.draft && Boolean(account.accountUuid) && account.accountUuid === liveUuid;
    const location = isActive ? this.#configs.live() : this.#configs.vault(account.vaultDir);
    const report = this.#configs.report(location);
    const state = deriveAccountState(account, liveUuid, { loggedIn: report.loggedIn, profileUuid: report.profile?.accountUuid ?? null });
    return { account, state, location, report };
  }
}

/** The non-secret snapshot worth remembering from a connected view. */
export function snapshotOf(view: AccountView): ProfileSnapshot {
  return {
    accountUuid: view.accountUuid as string,
    email: view.email,
    displayName: view.displayName,
    organizationName: view.organizationName,
    subscriptionType: view.subscriptionType,
    rateLimitTier: view.rateLimitTier,
  };
}
