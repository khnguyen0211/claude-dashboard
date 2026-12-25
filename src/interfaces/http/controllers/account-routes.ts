// /api/accounts/* (session required). Maps HTTP to the account use cases: reads typed input, calls
// one use case, returns its result. No business rule here (they live in AccountPolicy / use cases).
import type { AccountQueries } from '../../../application/accounts/account-queries.ts';
import type { AccountSessionActions } from '../../../application/accounts/account-session-actions.ts';
import type { RunningAccounts } from '../../../application/accounts/running-accounts.ts';
import type { AccountUsage } from '../../../application/accounts/account-usage.ts';
import type { ConnectAccount } from '../../../application/accounts/connect-account.ts';
import type { RemoveAccount } from '../../../application/accounts/remove-account.ts';
import type { StartUsageWindow } from '../../../application/accounts/start-usage-window.ts';
import type { SwitchAccount } from '../../../application/accounts/switch/switch-account.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { ok, type Router } from '../router.ts';
import { optionalBoolean, optionalIntegerArray, optionalObject, optionalString } from '../request-fields.ts';

export interface AccountRouteDeps {
  readonly queries: Pick<AccountQueries, 'list' | 'status'>;
  readonly connect: Pick<ConnectAccount, 'startDraft' | 'commit' | 'discard'>;
  readonly sessions: Pick<
    AccountSessionActions,
    'startLogin' | 'submitLoginCode' | 'loginStatus' | 'cancelLogin' | 'logout' | 'openTerminal'
  >;
  readonly usage: Pick<AccountUsage, 'limits' | 'tokenUsage' | 'lastKnownLimits' | 'limitHistory'>;
  readonly runningAccounts: Pick<RunningAccounts, 'counts'>;
  readonly remove: Pick<RemoveAccount, 'execute'>;
  readonly startUsageWindow: Pick<StartUsageWindow, 'execute'>;
  readonly switching: Pick<SwitchAccount, 'preview' | 'execute'>;
}

export function registerAccountRoutes(router: Router, d: AccountRouteDeps): void {
  router
    // Connected accounts (active first) | a new draft for the "connect account" popup
    .get('/api/accounts', () => ok(d.queries.list()))
    .post('/api/accounts', () => ok(d.connect.startDraft()))
    // Conversations open with each account right now (the machine's one, and accounts in terminals of their own)
    .get('/api/accounts/running', async () => ok(await d.runningAccounts.counts()))
    .get('/api/accounts/:id/status', (ctx) => ok(d.queries.status(ctx.params.id as string)))

    // Draft lifecycle
    .post('/api/accounts/:id/commit', (ctx) => ok(d.connect.commit(ctx.params.id as string)))
    .post('/api/accounts/:id/discard', (ctx) => {
      d.connect.discard(ctx.params.id as string);
      return ok({ ok: true });
    })

    // Sensitive: the use case asks for a fresh passkey assertion made for "delete:<id>"
    .post('/api/accounts/:id/delete', async (ctx) => {
      const body = await ctx.body();
      return ok(
        await d.remove.execute(ctx.params.id as string, {
          deleteDir: optionalBoolean(body, 'deleteDir'),
          assertion: optionalObject(body, 'assertion'),
        }),
      );
    })

    // Limits from Claude Code's own /usage (`?fresh=1` bypasses the short cache); token usage (active only)
    // The last real /usage figures of every account (shown dimmed while fresh ones load)
    .get('/api/accounts/limits/latest', () => ok(d.usage.lastKnownLimits()))
    .get('/api/accounts/:id/limits', async (ctx) =>
      ok(await d.usage.limits(ctx.params.id as string, { fresh: ctx.query.get('fresh') === '1' })),
    )
    // Its past readings, 7 days (the chart of the Accounts page, plan 11)
    .get('/api/accounts/:id/limits/history', (ctx) => ok(d.usage.limitHistory(ctx.params.id as string)))
    .get('/api/accounts/:id/usage', async (ctx) => ok(await d.usage.tokenUsage(ctx.params.id as string)))

    // Switch: preview the Claude Code sessions it closes, then switch with the confirmed list
    .get('/api/accounts/:id/switch-preview', async (ctx) => ok(await d.switching.preview(ctx.params.id as string)))
    .post('/api/accounts/:id/switch', async (ctx) => {
      const confirmedPids = optionalIntegerArray(await ctx.body(), 'confirmedPids');
      if (!confirmedPids) throw new DomainError('CONFIRMED_SESSIONS_MISSING');
      return ok(await d.switching.execute(ctx.params.id as string, { confirmedPids }));
    })

    // "Start session" and terminals
    .post('/api/accounts/:id/activate', async (ctx) => ok(await d.startUsageWindow.execute(ctx.params.id as string)))
    .post('/api/accounts/:id/terminal', async (ctx) => {
      const body = await ctx.body();
      return ok(d.sessions.openTerminal(ctx.params.id as string, optionalString(body, 'mode'), optionalString(body, 'cwd')));
    })

    // Web login through the official `claude auth login`
    .get('/api/accounts/:id/login', (ctx) => ok(d.sessions.loginStatus(ctx.params.id as string)))
    .post('/api/accounts/:id/login', async (ctx) =>
      ok(d.sessions.startLogin(ctx.params.id as string, optionalString(await ctx.body(), 'email'))),
    )
    .post('/api/accounts/:id/login/code', async (ctx) =>
      ok(d.sessions.submitLoginCode(ctx.params.id as string, optionalString(await ctx.body(), 'code'))),
    )
    .post('/api/accounts/:id/login/cancel', (ctx) => {
      d.sessions.cancelLogin(ctx.params.id as string);
      return ok({ status: 'idle' });
    })
    .post('/api/accounts/:id/logout', async (ctx) => ok({ message: await d.sessions.logout(ctx.params.id as string) }));
}
