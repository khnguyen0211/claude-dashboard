// /api/handbook/* (session required): personal Claude Code handbook pages + the setup map.
//   GET  /api/handbook              -> [{ id, title }]
//   GET  /api/handbook/pages/:id    -> { id, title, content, version }
//   POST /api/handbook/pages/:id    { content, baseVersion } -> saved page (refused if edited elsewhere)
//   POST /api/handbook/pages        { title } -> new page
//   GET  /api/handbook/setup-map    -> real accounts / ~/.claude / projects setup (overview diagram)
import { MAX_PAGE_CHARS, type HandbookPage, type HandbookPageSummary } from '../../../domain/handbook/handbook-page.ts';
import { ok, type Router } from '../router.ts';
import { optionalString, requiredString } from '../request-fields.ts';

/** Body limit for a page save: the page itself plus room for the JSON envelope. */
const MAX_SAVE_BODY_CHARS = MAX_PAGE_CHARS + 1_000;

export interface HandbookPages {
  list(): HandbookPageSummary[];
  read(id: unknown): HandbookPage;
  save(id: unknown, content: unknown, baseVersion: unknown): HandbookPage;
  create(title: unknown): HandbookPage;
}

export interface HandbookRouteDeps {
  readonly pages: HandbookPages;
  /** Real accounts / ~/.claude / projects setup for the overview diagram. */
  readonly setupMap: () => unknown;
}

export function registerHandbookRoutes(router: Router, { pages, setupMap }: HandbookRouteDeps): void {
  router
    .get('/api/handbook', () => ok(pages.list()))
    .get('/api/handbook/setup-map', () => ok(setupMap()))
    .post('/api/handbook/pages', async (ctx) => ok(pages.create(optionalString(await ctx.body(), 'title'))))
    .get('/api/handbook/pages/:id', (ctx) => ok(pages.read(ctx.params.id)))
    .post('/api/handbook/pages/:id', async (ctx) => {
      const body = await ctx.body(MAX_SAVE_BODY_CHARS);
      return ok(pages.save(ctx.params.id, requiredString(body, 'content'), optionalString(body, 'baseVersion')));
    });
}
