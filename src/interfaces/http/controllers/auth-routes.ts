// /api/auth/* (public): the passkey gate. Register (first time: setup code; later: session +
// step-up), log in, step-up options for one sensitive action, log out. Failures are logged as a
// troubleshooting aid (Windows Hello errors are otherwise hard to diagnose).
import type { IncomingMessage } from 'node:http';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { ok, type RouteHandler, type Router } from '../router.ts';
import { optionalObject, optionalString, requiredString } from '../request-fields.ts';

/** Step-up purposes are "<action>:<id>"; add-passkey uses the fixed id "owner". */
const STEP_UP_ACTIONS: ReadonlySet<string> = new Set(['delete', 'memory-enable', 'memory-disable', 'add-passkey']);
const STEP_UP_ID = /^[a-z0-9-]{1,64}$/;

export interface PasskeyOperations {
  status(): { registered: boolean };
  registrationOptions(request: { setupCode?: string | undefined; assertion?: unknown; authenticated: boolean }): Promise<unknown>;
  verifyRegistration(response: unknown): Promise<void>;
  authenticationOptions(purpose?: string): Promise<unknown>;
  verifyAuthentication(response: unknown, purpose?: string): Promise<void>;
}

export interface SessionCookies {
  /** Set-Cookie value of a new session. */
  create(): string;
  /** Set-Cookie value that clears the request's session. */
  destroy(req: Pick<IncomingMessage, 'headers'>): string;
}

export interface AuthRouteDeps {
  readonly passkeys: PasskeyOperations;
  readonly sessions: SessionCookies;
}

function logged(name: string, handler: RouteHandler): RouteHandler {
  return async (ctx) => {
    try {
      return await handler(ctx);
    } catch (err) {
      console.warn(`[passkey] ${name} failed: ${DomainError.is(err) ? err.code : String(err)}`);
      throw err;
    }
  };
}

export function registerAuthRoutes(router: Router, { passkeys, sessions }: AuthRouteDeps): void {
  const signedIn = () => ok({ ok: true }, { 'Set-Cookie': sessions.create() });

  router
    .get('/api/auth/status', (ctx) => ok({ ...passkeys.status(), authenticated: ctx.authenticated }), 'public')
    .post(
      '/api/auth/register/options',
      logged('register/options', async (ctx) => {
        const body = await ctx.body();
        const options = await passkeys.registrationOptions({
          setupCode: optionalString(body, 'setupCode'),
          assertion: optionalObject(body, 'assertion'),
          authenticated: ctx.authenticated,
        });
        return ok(options);
      }),
      'public',
    )
    // Registering proves possession of the platform authenticator: signed in right away
    .post(
      '/api/auth/register/verify',
      logged('register/verify', async (ctx) => {
        await passkeys.verifyRegistration(await ctx.body());
        return signedIn();
      }),
      'public',
    )
    .post(
      '/api/auth/login/options',
      logged('login/options', async () => ok(await passkeys.authenticationOptions())),
      'public',
    )
    .post(
      '/api/auth/login/verify',
      logged('login/verify', async (ctx) => {
        await passkeys.verifyAuthentication(await ctx.body());
        return signedIn();
      }),
      'public',
    )
    // Step-up: a fresh assertion bound to one sensitive action on one target (session required)
    .post(
      '/api/auth/step-up/options',
      logged('step-up/options', async (ctx) => {
        const body = await ctx.body();
        const action = requiredString(body, 'action');
        const id = requiredString(body, 'accountId');
        if (!STEP_UP_ACTIONS.has(action) || !STEP_UP_ID.test(id)) throw new DomainError('INVALID_REQUEST');
        return ok(await passkeys.authenticationOptions(`${action}:${id}`));
      }),
    )
    .post('/api/auth/logout', (ctx) => ok({ ok: true }, { 'Set-Cookie': sessions.destroy(ctx.req) }), 'public');
}
