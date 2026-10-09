// /api/handbook/* (session required): personal Claude Code handbook pages + the setup map.
//   GET  /api/handbook              -> [{ id, title }]
//   GET  /api/handbook/pages/:id    -> { id, title, content, version }
//   POST /api/handbook/pages/:id    { content, baseVersion } -> saved page (refused if edited elsewhere)
//   POST /api/handbook/pages        { title } -> new page
//   GET  /api/handbook/setup-map    -> real accounts / ~/.claude / projects setup (overview diagram)
import { listPages, readPage, savePage, createPage, MAX_PAGE_CHARS } from '../../../../lib/handbook/handbook-store.js';
import { getClaudeSetupMap } from '../../../../lib/setup-map/claude-setup-map-service.js';
import { ok, type Router } from '../router.ts';
import { optionalString, requiredString } from '../request-fields.ts';

/** Body limit for a page save: the page itself plus room for the JSON envelope. */
const MAX_SAVE_BODY_CHARS = MAX_PAGE_CHARS + 1_000;

export function registerHandbookRoutes(router: Router): void {
  router
    .get('/api/handbook', () => ok(listPages()))
    .get('/api/handbook/setup-map', () => ok(getClaudeSetupMap()))
    .post('/api/handbook/pages', async (ctx) => ok(createPage(optionalString(await ctx.body(), 'title'))))
    .get('/api/handbook/pages/:id', (ctx) => ok(readPage(ctx.params.id)))
    .post('/api/handbook/pages/:id', async (ctx) => {
      const body = await ctx.body(MAX_SAVE_BODY_CHARS);
      return ok(savePage(ctx.params.id, requiredString(body, 'content'), optionalString(body, 'baseVersion')));
    });
}
