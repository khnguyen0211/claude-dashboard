// /api/projects/:id/conversations/* (session required): the conversations Claude Code keeps for a project
// (plans/05 §6). Reads typed input, calls one query / use case, returns its result. A conversation is only
// ever named by its session id and found through the index: no file path ever comes from a request.
import type { ConversationQueries } from '../../../application/conversations/conversation-queries.ts';
import type { MarkConversation } from '../../../application/conversations/mark-conversation.ts';
import { ok, type Router } from '../router.ts';
import { maybeBoolean, optionalQueryIndex } from '../request-fields.ts';

export interface ConversationRouteDeps {
  readonly conversationQueries: Pick<ConversationQueries, 'list' | 'read'>;
  readonly markConversation: Pick<MarkConversation, 'execute'>;
}

export function registerConversationRoutes(router: Router, d: ConversationRouteDeps): void {
  router
    // The list (newest first) + "still reading" progress; q = search ("hidden:" = hidden ones), starred=1, running=1
    .get('/api/projects/:id/conversations', async (ctx) =>
      ok(
        await d.conversationQueries.list(ctx.params.id as string, {
          q: ctx.query.get('q') ?? '',
          starred: ctx.query.get('starred') === '1',
          running: ctx.query.get('running') === '1',
        }),
      ),
    )
    // A page of its turns (latest first page; before = the index of the oldest turn shown, for older ones)
    .get('/api/projects/:id/conversations/:sid', async (ctx) =>
      ok(await d.conversationQueries.read(ctx.params.id as string, ctx.params.sid as string, optionalQueryIndex(ctx.query, 'before'))),
    )
    // ★ / hidden: the dashboard's own marks, Claude Code's transcript is never touched
    .post('/api/projects/:id/conversations/:sid/mark', async (ctx) => {
      const body = await ctx.body();
      const change = { starred: maybeBoolean(body, 'starred'), hidden: maybeBoolean(body, 'hidden') };
      return ok(await d.markConversation.execute(ctx.params.id as string, ctx.params.sid as string, change));
    });
}
