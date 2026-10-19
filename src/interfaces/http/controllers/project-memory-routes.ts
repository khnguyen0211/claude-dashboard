// /api/memory-shares/* (session required): project-shared memory (was /api/projects/*, renamed for the Projects
// feature, plan 04 T1.12). Turning it on/off needs a fresh passkey assertion bound to "memory-<action>:<projectId>" (asked by the use case).
import type { ProjectMemory } from '../../../application/memory/project-memory.ts';
import { ok, type Router } from '../router.ts';
import { optionalObject, requiredString } from '../request-fields.ts';

export interface ProjectMemoryRouteDeps {
  readonly projectMemory: Pick<ProjectMemory, 'listKnown' | 'status' | 'enable' | 'disable'>;
}

export function registerProjectMemoryRoutes(router: Router, { projectMemory }: ProjectMemoryRouteDeps): void {
  router
    .get('/api/memory-shares', () => ok(projectMemory.listKnown()))
    .post('/api/memory-shares/status', async (ctx) => ok(projectMemory.status(requiredString(await ctx.body(), 'path'))))
    .post('/api/memory-shares/enable', async (ctx) => {
      const body = await ctx.body();
      return ok(await projectMemory.enable(requiredString(body, 'path'), optionalObject(body, 'assertion')));
    })
    .post('/api/memory-shares/disable', async (ctx) => {
      const body = await ctx.body();
      return ok(await projectMemory.disable(requiredString(body, 'path'), optionalObject(body, 'assertion')));
    });
}
