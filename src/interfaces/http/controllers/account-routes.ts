// /api/accounts/* (session required). Maps HTTP to the account operations; no business rules here.
// Until Phase 4 the operations are the lib/ modules; then they become use cases.
import { getAccounts, getAccount, addDraftAccount } from '../../../../lib/accounts/account-registry.js';
import { discardDraft } from '../../../../lib/accounts/account-config-dir-cleanup.js';
import { readAccountStatus } from '../../../../lib/accounts/account-status-reader.js';
import { scanUsageEntries } from '../../../../lib/usage/session-log-usage-scanner.js';
import { summarizeUsage } from '../../../../lib/usage/usage-summary-aggregator.js';
import { setupSecondaryConfigDir } from '../../../../lib/accounts/account-config-dir-setup.js';
import { startLogin, submitLoginCode, getLoginStatus, cancelLogin, logout } from '../../../../lib/accounts/claude-login-session-manager.js';
import { activateSession } from '../../../../lib/accounts/claude-session-activator.js';
import { readUsageLimits, invalidateUsageLimits } from '../../../../lib/usage/claude-usage-limits-reader.js';
import { switchToAccount, previewSwitch } from '../../../../lib/accounts/account-switch-service.js';
import { listConnectedAccounts, commitDraft } from '../../../../lib/accounts/account-listing.js';
import { assertRemovable, removeSavedAccount } from '../../../../lib/accounts/account-removal.js';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { ok, type RouteContext, type Router } from '../router.ts';
import { optionalBoolean, optionalIntegerArray, optionalObject, optionalString } from '../request-fields.ts';

type Account = NonNullable<ReturnType<typeof getAccount>>;
type SessionControl = NonNullable<Parameters<typeof switchToAccount>[1]>['sessionControl'];

export interface AccountRouteDeps {
  /** Throws unless `assertion` is a fresh passkey assertion made for `purpose`. */
  verifyStepUp(assertion: unknown, purpose: string): Promise<unknown>;
  launchTerminal(account: Account, mode: string | undefined, cwd: string | undefined): unknown;
  /** Running Claude Code processes for switches; undefined = the real OS. */
  sessionControl?: SessionControl;
}

function accountOf(ctx: RouteContext): Account {
  const account = getAccount(ctx.params.id as string);
  if (!account) throw new DomainError('ACCOUNT_NOT_FOUND');
  return account;
}

export function registerAccountRoutes(router: Router, deps: AccountRouteDeps): void {
  const { sessionControl } = deps;

  router
    // Connected accounts (active first) | a new draft for the "connect account" popup
    .get('/api/accounts', () => ok(listConnectedAccounts()))
    .post('/api/accounts', () => {
      const account = addDraftAccount() as Account;
      return ok({ id: account.id, log: setupSecondaryConfigDir(account) });
    })
    .get('/api/accounts/:id/status', (ctx) => ok(readAccountStatus(accountOf(ctx))))

    // Draft lifecycle
    .post('/api/accounts/:id/commit', (ctx) => ok(commitDraft(accountOf(ctx))))
    .post('/api/accounts/:id/discard', (ctx) => {
      const { id } = accountOf(ctx);
      cancelLogin(id);
      discardDraft(id);
      return ok({ ok: true });
    })

    // Sensitive: a fresh passkey assertion made for exactly this action + account
    .post('/api/accounts/:id/delete', async (ctx) => {
      const account = accountOf(ctx);
      const body = await ctx.body();
      assertRemovable(account); // before asking for Windows Hello
      await deps.verifyStepUp(optionalObject(body, 'assertion'), `delete:${account.id}`);
      return ok(await removeSavedAccount(account, { deleteDir: optionalBoolean(body, 'deleteDir') }));
    })

    // Limits from Claude Code's own /usage (`?fresh=1` bypasses the short cache)
    .get('/api/accounts/:id/limits', async (ctx) => ok(await readUsageLimits(accountOf(ctx), { fresh: ctx.query.get('fresh') === '1' })))
    // Token usage from the shared session logs: machine-wide, so only served for the active account
    .get('/api/accounts/:id/usage', async (ctx) => {
      const account = accountOf(ctx);
      if (!account.isActive) throw new DomainError('USAGE_ONLY_FOR_ACTIVE');
      return ok(summarizeUsage(await scanUsageEntries(account.projectsDir)));
    })

    // Switch: preview the Claude Code processes it closes, then switch with the confirmed list
    .get('/api/accounts/:id/switch-preview', async (ctx) => ok(await previewSwitch(accountOf(ctx).id, { sessionControl })))
    .post('/api/accounts/:id/switch', async (ctx) => {
      const account = accountOf(ctx);
      const confirmedPids = optionalIntegerArray(await ctx.body(), 'confirmedPids');
      if (!confirmedPids) throw new DomainError('CONFIRMED_SESSIONS_MISSING');
      const result = await switchToAccount(account.id, { confirmedPids, sessionControl });
      for (const a of getAccounts()) invalidateUsageLimits(a.id); // tokens moved between dirs
      return ok(result);
    })

    // "Bắt đầu phiên": send Hi so the account's usage window starts now
    .post('/api/accounts/:id/activate', async (ctx) => {
      const account = accountOf(ctx);
      if (!readAccountStatus(account).connected) throw new DomainError('ACCOUNT_NOT_CONNECTED');
      try {
        return ok(await activateSession(account));
      } finally {
        invalidateUsageLimits(account.id); // the session window may have just started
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
    .get('/api/accounts/:id/login', (ctx) => ok(getLoginStatus(accountOf(ctx).id)))
    .post('/api/accounts/:id/login', async (ctx) => ok(startLogin(accountOf(ctx), optionalString(await ctx.body(), 'email'))))
    .post('/api/accounts/:id/login/code', async (ctx) => ok(submitLoginCode(accountOf(ctx).id, optionalString(await ctx.body(), 'code'))))
    .post('/api/accounts/:id/login/cancel', (ctx) => {
      cancelLogin(accountOf(ctx).id);
      return ok({ status: 'idle' });
    })
    .post('/api/accounts/:id/logout', async (ctx) => ok({ message: await logout(accountOf(ctx)) }));
}
