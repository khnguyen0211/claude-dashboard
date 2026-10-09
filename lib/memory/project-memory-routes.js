// /api/projects/* — project-shared memory (protected; caller must check the session first).
// Enabling/disabling changes a project's Claude Code settings, so it requires a fresh
// passkey assertion bound to "memory-enable:<projectId>" / "memory-disable:<projectId>".
import { sendJson, readBody } from '../http/http-helpers.js';
import { verifyAuthentication } from '../auth/passkey-auth-service.js';
import { listKnownProjects, getProjectMemoryStatus, enableProjectMemory, disableProjectMemory } from './project-memory-service.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

/** `deps.verifyAuthentication` replaces the passkey check in tests. */
export async function handleProjectApi(req, res, parts, { verifyAuthentication: verifyStepUp = verifyAuthentication } = {}) {
  const route = `${req.method} ${parts.join('/')}`;
  switch (route) {
    case 'GET ':
      return sendJson(res, 200, listKnownProjects());
    case 'POST status':
      return sendJson(res, 200, getProjectMemoryStatus((await readBody(req)).path));
    case 'POST enable':
    case 'POST disable': {
      const action = parts[0];
      const { path, assertion } = await readBody(req);
      const { id } = getProjectMemoryStatus(path);
      await verifyStepUp(assertion, `memory-${action}:${id}`);
      return sendJson(res, 200, action === 'enable' ? enableProjectMemory(path) : disableProjectMemory(path));
    }
    default:
      throw new DomainError('ENDPOINT_NOT_FOUND');
  }
}
