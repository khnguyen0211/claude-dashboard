// /api/projects/* (session required): shortcuts to project folders (plan 04 Phase 1). Reads typed input,
// calls one use case, returns its result; rules live in the use cases and ProjectPolicy.
import type { AddProject } from '../../../application/projects/add-project.ts';
import type { BrowseProject } from '../../../application/projects/browse-project.ts';
import type { LaunchProject, LaunchRequest } from '../../../application/projects/launch-project.ts';
import type { OpenFolder } from '../../../application/projects/open-folder.ts';
import type { PickProjectFolder } from '../../../application/projects/pick-project-folder.ts';
import type { ProjectQueries } from '../../../application/projects/project-queries.ts';
import type { RemoveProject } from '../../../application/projects/remove-project.ts';
import type { UpdateProject } from '../../../application/projects/update-project.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import type { JsonObject } from '../request-body.ts';
import { ok, type Router } from '../router.ts';
import { maybeBoolean, optionalString, requiredString } from '../request-fields.ts';

export interface ProjectRouteDeps {
  readonly projectQueries: Pick<ProjectQueries, 'list' | 'get' | 'suggestions' | 'inspectPath' | 'running'>;
  readonly addProject: Pick<AddProject, 'execute'>;
  readonly updateProject: Pick<UpdateProject, 'execute'>;
  readonly removeProject: Pick<RemoveProject, 'execute'>;
  readonly launchProject: Pick<LaunchProject, 'execute'>;
  readonly openFolder: Pick<OpenFolder, 'execute'>;
  readonly pickProjectFolder: Pick<PickProjectFolder, 'execute'>;
  readonly browseProject: Pick<BrowseProject, 'tree' | 'file' | 'open'>;
}

const OPEN_APPS = new Set(['vscode', 'explorer']);

export function registerProjectRoutes(router: Router, d: ProjectRouteDeps): void {
  router
    // List (state, allowedActions, branch, last used) | running sessions per project (slower: loaded after)
    .get('/api/projects', async () => ok(await d.projectQueries.list()))
    .get('/api/projects/running', async () => ok(await d.projectQueries.running()))
    // The add form: folders Claude Code opened, and a check of the folder being typed
    .get('/api/projects/suggestions', async () => ok(await d.projectQueries.suggestions()))
    // The computer's folder dialog (instead of typing a path); { path: null } = cancelled
    .post('/api/projects/pick-folder', async (ctx) => ok(await d.pickProjectFolder.execute(optionalString(await ctx.body(), 'start'))))
    .post('/api/projects/inspect', async (ctx) => ok(d.projectQueries.inspectPath(requiredString(await ctx.body(), 'path'))))
    // "Open Claude" / "Resume a session": any usable folder, a project or not; never a default one (decision 92)
    .post('/api/folders/open', async (ctx) => {
      const body = await ctx.body();
      const mode = requiredString(body, 'mode');
      if (mode !== 'new' && mode !== 'choose') throw new DomainError('INVALID_REQUEST');
      return ok(
        await d.openFolder.execute({ path: requiredString(body, 'path'), mode, accountId: optionalString(body, 'accountId') ?? null }),
      );
    })
    .post('/api/projects', async (ctx) => {
      const body = await ctx.body();
      const id = d.addProject.execute({
        path: requiredString(body, 'path'),
        name: optionalString(body, 'name'),
        color: optionalString(body, 'color'),
        pinned: maybeBoolean(body, 'pinned'),
      });
      return ok(await d.projectQueries.get(id));
    })
    .post('/api/projects/:id/update', async (ctx) => {
      const body = await ctx.body();
      const id = ctx.params.id as string;
      d.updateProject.execute(id, {
        name: optionalString(body, 'name'),
        path: optionalString(body, 'path'),
        color: optionalString(body, 'color'),
        pinned: maybeBoolean(body, 'pinned'),
      });
      return ok(await d.projectQueries.get(id));
    })
    .post('/api/projects/:id/remove', (ctx) => {
      d.removeProject.execute(ctx.params.id as string);
      return ok({ ok: true });
    })
    // The "Source" tab: one folder level, one file (read-only), open an entry in VS Code / Explorer
    .get('/api/projects/:id/tree', async (ctx) => ok(await d.browseProject.tree(ctx.params.id as string, ctx.query.get('dir') ?? '')))
    .get('/api/projects/:id/file', async (ctx) => ok(await d.browseProject.file(ctx.params.id as string, ctx.query.get('path') ?? '')))
    .post('/api/projects/:id/open', async (ctx) => {
      const body = await ctx.body();
      const app = requiredString(body, 'app');
      if (!OPEN_APPS.has(app)) throw new DomainError('INVALID_REQUEST');
      await d.browseProject.open(ctx.params.id as string, optionalString(body, 'path') ?? '', app as 'vscode' | 'explorer');
      return ok({ ok: true });
    })
    // Opens Claude Code in the project's folder, with the machine's account or `accountId`: a new conversation, or the one the owner
    // chose (resume / fork; ifRunning = the answer when it runs in another terminal). No "latest" (decision 53).
    .post('/api/projects/:id/launch', async (ctx) =>
      ok(await d.launchProject.execute(ctx.params.id as string, launchRequest(await ctx.body()))),
    );
}

function launchRequest(body: JsonObject): LaunchRequest {
  const mode = requiredString(body, 'mode');
  const accountId = optionalString(body, 'accountId') ?? null;
  if (mode === 'new') return { mode, accountId };
  // A turn branch (plans/09 §4.2): the conversation + the end of the turn to cut after (checked by the use case)
  if (mode === 'turn-branch')
    return { mode, accountId, sessionId: requiredString(body, 'sessionId'), branchPoint: requiredString(body, 'branchPoint') };
  const ifRunning = optionalString(body, 'ifRunning') ?? null;
  if ((mode !== 'resume' && mode !== 'fork') || (ifRunning !== null && ifRunning !== 'open' && ifRunning !== 'fork'))
    throw new DomainError('INVALID_REQUEST');
  return { mode, accountId, sessionId: requiredString(body, 'sessionId'), ifRunning };
}
