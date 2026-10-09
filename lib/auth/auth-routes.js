// /api/auth/* — public endpoints for the passkey gate.
import { sendJson, readBody } from '../http/http-helpers.js';
import { isAuthenticated, createSession, destroySession } from './auth-session-store.js';
import {
  authStatus,
  registrationOptions,
  verifyRegistration,
  authenticationOptions,
  verifyAuthentication,
} from './passkey-auth-service.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

// Step-up purposes "<action>:<id>"; add-passkey uses the fixed id "owner"
const STEP_UP_ACTIONS = new Set(['delete', 'memory-enable', 'memory-disable', 'add-passkey']);

export async function handleAuthApi(req, res, action) {
  try {
    return await routeAuth(req, res, `${req.method} ${action}`);
  } catch (err) {
    console.warn(`[passkey] ${req.method} ${action} failed: ${err.code ?? err.message}`); // aid troubleshooting
    throw err;
  }
}

async function routeAuth(req, res, route) {
  switch (route) {
    case 'GET status':
      return sendJson(res, 200, { ...authStatus(), authenticated: isAuthenticated(req) });

    case 'POST register/options': {
      const { setupCode, assertion } = await readBody(req);
      return sendJson(res, 200, await registrationOptions({ setupCode, assertion, authenticated: isAuthenticated(req) }));
    }
    case 'POST register/verify':
      await verifyRegistration(await readBody(req));
      // Registering proves possession of the platform authenticator -> sign in right away
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': createSession() });

    case 'POST login/options':
      return sendJson(res, 200, await authenticationOptions());
    case 'POST login/verify':
      await verifyAuthentication(await readBody(req));
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': createSession() });

    // Step-up: fresh passkey assertion bound to one sensitive action on one account
    case 'POST step-up/options': {
      if (!isAuthenticated(req)) throw new DomainError('UNAUTHORIZED');
      const { action, accountId } = await readBody(req);
      if (!STEP_UP_ACTIONS.has(action) || !/^[a-z0-9-]{1,64}$/.test(String(accountId))) throw new DomainError('INVALID_REQUEST');
      return sendJson(res, 200, await authenticationOptions(`${action}:${accountId}`));
    }

    case 'POST logout':
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': destroySession(req) });

    default:
      throw new DomainError('ENDPOINT_NOT_FOUND');
  }
}
