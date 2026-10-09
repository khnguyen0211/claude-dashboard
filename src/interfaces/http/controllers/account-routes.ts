// /api/accounts/* (session required). Maps HTTP to the account operations; no business rules here.
// Until Phase 4 some operations are still lib/ modules; then they become use cases.
import { getAccounts, getAccount, addDraftAccount } from '../../../../lib/accounts/account-registry.js';
import { discardDraft } from '../../../../lib/accounts/account-config-dir-cleanup.js';
import { readAccountStatus } from '../../../../lib/accounts/account-status-reader.js';
import { setupSecondaryConfigDir } from '../../../../lib/accounts/account-config-dir-setup.js';
import { switchToAccount, previewSwitch } from '../../../../lib/accounts/account-switch-service.js';
import { listConnectedAccounts, commitDraft } from '../../../../lib/accounts/account-listing.js';
import { assertRemovable, removeSavedAccount } from '../../../../lib/accounts/account-removal.js';
import type { ActivationRepository } from '../../../application/ports/activation-repository.ts';
import type { ClaudeSessionManager } from '../../../application/ports/claude-session-manager.ts';
import type { StartUsageWindow } from '../../../application/accounts/start-usage-window.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { summarizeUsage, type TokenUsageEntry } from '../../../domain/usage/usage-summary.ts';
import { ok, type RouteContext, type Router } from '../router.ts';
import { optionalBoolean, optionalIntegerArray, optionalObject, optionalString } from '../request-fields.ts';

export type Account = NonNullable<ReturnType<typeof getAccount>>;

/** What the routes need from the Claude login runs (consumer-side interface). */
export interface LoginOperations {
  start(account: Account, email?: string): unknown;
  submitCode(accountId: string, code: string | undefined): unknown;
  status(accountId: string): unknown;
  cancel(accountId: string): void;
  logout(account: Account): Promise<string>;
}

/** What the routes need from the /usage limits reader. */
export interface LimitsOperations {
  read(account: Account, options: { fresh: boolean }): Promise<unknown>;
  invalidate(accountId: string): void;
}

export interface AccountRouteDeps {
  /** Throws unless `assertion` is a fresh passkey assertion made for `purpose`. */
  verifyStepUp(assertion: unknown, purpose: string): Promise<unknown>;
  launchTerminal(account: Account, mode: string | undefined, cwd: string | undefined): unknown;
  /** Running Claude Code sessions for switches; undefined = the real OS. */
  readonly sessionManager?: ClaudeSessionManager;
  readonly logins: LoginOperations;
  readonly limits: LimitsOperations;
  readonly startUsageWindow: Pick<StartUsageWindow, 'execute'>;
  readonly activations: ActivationRepository;
  /** Token usage entries from the transcripts in a projects dir. */
  readonly transcripts: { read(projectsDir: string): Promise<TokenUsageEntry[]> };
}

function accountOf(ctx: RouteContext): Account {
  const account = getAccount(ctx.params.id as string);
  if (!account) throw new DomainError('ACCOUNT_NOT_FOUND');
  return account;
}

export function registerAccountRoutes(router: Router, deps: AccountRouteDeps): void {
  const { sessionManager, logins, limits, activations } = deps;

  router
    // Connected accounts (active first) | a new draft for the "connect account" popup
    .get('/api/accounts', () => ok(listConnectedAccounts(activations)))
    .post('/api/accounts', () => {
      const account = addDraftAccount() as Account;
      return ok({ id: account.id, log: setupSecondaryConfigDir(account) });
    })
    .get('/api/accounts/:id/status', (ctx) => ok(readAccountStatus(accountOf(ctx))))

    // Draft lifecycle
    .post('/api/accounts/:id/commit', (ctx) => ok(commitDraft(accountOf(ctx))))
    .post('/api/accounts/:id/discard', (ctx) => {
      const { id } = accountOf(ctx);
      logins.cancel(id);
      discardDraft(id);
      return ok({ ok: true });
    })

    // Sensitive: a fresh passkey assertion made for exactly this action + account
    .post('/api/accounts/:id/delete', async (ctx) => {
      const account = accountOf(ctx);
      const body = await ctx.body();
      assertRemovable(account); // before asking for Windows Hello
      await deps.verifyStepUp(optionalObject(body, 'assertion'), `delete:${account.id}`);
      return ok(await removeSavedAccount(account, { deleteDir: optionalBoolean(body, 'deleteDir'), logins, activations }));
    })

    // Limits from Claude Code's own /usage (`?fresh=1` bypasses the short cache)
    .get('/api/accounts/:id/limits', async (ctx) => ok(await limits.read(accountOf(ctx), { fresh: ctx.query.get('fresh') === '1' })))
    // Token usage from the shared session logs: machine-wide, so only served for the active account
    .get('/api/accounts/:id/usage', async (ctx) => {
      const account = accountOf(ctx);
      if (!account.isActive) throw new DomainError('USAGE_ONLY_FOR_ACTIVE');
      return ok(summarizeUsage(await deps.transcripts.read(account.projectsDir)));
    })

    // Switch: preview the Claude Code processes it closes, then switch with the confirmed list
    .get('/api/accounts/:id/switch-preview', async (ctx) => ok(await previewSwitch(accountOf(ctx).id, { sessionManager })))
    .post('/api/accounts/:id/switch', async (ctx) => {
      const account = accountOf(ctx);
      const confirmedPids = optionalIntegerArray(await ctx.body(), 'confirmedPids');
      if (!confirmedPids) throw new DomainError('CONFIRMED_SESSIONS_MISSING');
      const result = await switchToAccount(account.id, { confirmedPids, sessionManager });
      for (const a of getAccounts()) limits.invalidate(a.id); // tokens moved between dirs
      return ok(result);
    })

    // "Bắt đầu phiên": send Hi so the account's usage window starts now
    .post('/api/accounts/:id/activate', async (ctx) => {
      const account = accountOf(ctx);
      if (!readAccountStatus(account).connected) throw new DomainError('ACCOUNT_NOT_CONNECTED');
      try {
        return ok(await deps.startUsageWindow.execute(account));
      } finally {
        limits.invalidate(account.id); // the session window may have just started
      }
    })
    .post('/api/accounts/:id/terminal', async (ctx) => {
      const account = accountOf(ctx);
      const body = await ctx.body();
      const mode = optionalString(body, 'mode');
      if (mode !== 'login' && !account.isActive) throw new DomainError('TERMINAL_ONLY_FOR_ACTIVE');
      return ok(deps.launchTerminal(account, mode, optionalString(body, 'cwd')));
    })

    // Web login through the official `claude auth login`
    .get('/api/accounts/:id/login', (ctx) => ok(logins.status(accountOf(ctx).id)))
    .post('/api/accounts/:id/login', async (ctx) => ok(logins.start(accountOf(ctx), optionalString(await ctx.body(), 'email'))))
    .post('/api/accounts/:id/login/code', async (ctx) => ok(logins.submitCode(accountOf(ctx).id, optionalString(await ctx.body(), 'code'))))
    .post('/api/accounts/:id/login/cancel', (ctx) => {
      logins.cancel(accountOf(ctx).id);
      return ok({ status: 'idle' });
    })
    .post('/api/accounts/:id/logout', async (ctx) => ok({ message: await logins.logout(accountOf(ctx)) }));
}
