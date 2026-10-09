// /api/auth/* (public): the passkey gate. Register (first time: setup code; later: session +
// step-up), log in, step-up options for one sensitive action, log out. Failures are logged as a
// troubleshooting aid (Windows Hello errors are otherwise hard to diagnose).
import { createSession, destroySession } from '../../../../lib/auth/auth-session-store.js';
import {
  authStatus,
  registrationOptions,
  verifyRegistration,
  authenticationOptions,
  verifyAuthentication,
} from '../../../../lib/auth/passkey-auth-service.js';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { ok, type RouteHandler, type Router } from '../router.ts';
import { optionalObject, optionalString, requiredString } from '../request-fields.ts';

/** Step-up purposes are "<action>:<id>"; add-passkey uses the fixed id "owner". */
const STEP_UP_ACTIONS: ReadonlySet<string> = new Set(['delete', 'memory-enable', 'memory-disable', 'add-passkey']);
const STEP_UP_ID = /^[a-z0-9-]{1,64}$/;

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

export function registerAuthRoutes(router: Router): void {
  const signedIn = () => ok({ ok: true }, { 'Set-Cookie': createSession() });

  router
    .get('/api/auth/status', (ctx) => ok({ ...authStatus(), authenticated: ctx.authenticated }), 'public')
    .post(
      '/api/auth/register/options',
      logged('register/options', async (ctx) => {
        const body = await ctx.body();
        const options = await registrationOptions({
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
        await verifyRegistration(await ctx.body());
        return signedIn();
      }),
      'public',
    )
    .post(
      '/api/auth/login/options',
      logged('login/options', async () => ok(await authenticationOptions())),
      'public',
    )
    .post(
      '/api/auth/login/verify',
      logged('login/verify', async (ctx) => {
        await verifyAuthentication(await ctx.body());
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
        return ok(await authenticationOptions(`${action}:${id}`));
      }),
    )
    .post('/api/auth/logout', (ctx) => ok({ ok: true }, { 'Set-Cookie': destroySession(ctx.req) }), 'public');
}
