// /api/projects/* (session required): project-shared memory. Enabling/disabling changes a project's
// Claude Code settings, so it needs a fresh passkey assertion bound to "memory-<action>:<projectId>".
import {
  listKnownProjects,
  getProjectMemoryStatus,
  enableProjectMemory,
  disableProjectMemory,
} from '../../../../lib/memory/project-memory-service.js';
import { ok, type RouteContext, type Router } from '../router.ts';
import { optionalObject, requiredString } from '../request-fields.ts';

export interface ProjectMemoryRouteDeps {
  verifyStepUp(assertion: unknown, purpose: string): Promise<unknown>;
}

export function registerProjectMemoryRoutes(router: Router, deps: ProjectMemoryRouteDeps): void {
  const toggle = (action: 'enable' | 'disable') => async (ctx: RouteContext) => {
    const body = await ctx.body();
    const dir = requiredString(body, 'path');
    const { id } = getProjectMemoryStatus(dir);
    await deps.verifyStepUp(optionalObject(body, 'assertion'), `memory-${action}:${id}`);
    return ok(action === 'enable' ? enableProjectMemory(dir) : disableProjectMemory(dir));
  };

  router
    .get('/api/projects', () => ok(listKnownProjects()))
    .post('/api/projects/status', async (ctx) => ok(getProjectMemoryStatus(requiredString(await ctx.body(), 'path'))))
    .post('/api/projects/enable', toggle('enable'))
    .post('/api/projects/disable', toggle('disable'));
}
