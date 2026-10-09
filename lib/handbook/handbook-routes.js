// /api/handbook/* — personal Claude Code handbook pages (protected; caller must check the session first).
//   GET  /api/handbook              -> [{id, title}]
//   GET  /api/handbook/pages/<id>   -> {id, title, content, version}
//   POST /api/handbook/pages/<id>   {content, baseVersion} -> saved page
//   POST /api/handbook/pages        {title} -> new page
//   GET  /api/handbook/setup-map    -> real accounts / ~/.claude / projects setup (overview diagram)
import { sendJson, readBody } from '../http/http-helpers.js';
import { listPages, readPage, savePage, createPage, MAX_PAGE_CHARS } from './handbook-store.js';
import { getClaudeSetupMap } from '../setup-map/claude-setup-map-service.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

export async function handleHandbookApi(req, res, parts) {
  const [section, id, ...rest] = parts;
  if (!section && req.method === 'GET') return sendJson(res, 200, listPages());
  if (section === 'setup-map' && !id && req.method === 'GET') return sendJson(res, 200, getClaudeSetupMap());
  if (section !== 'pages' || rest.length) throw new DomainError('ENDPOINT_NOT_FOUND');

  if (!id && req.method === 'POST') return sendJson(res, 200, createPage((await readBody(req)).title));
  if (id && req.method === 'GET') return sendJson(res, 200, readPage(id));
  if (id && req.method === 'POST') {
    const { content, baseVersion } = await readBody(req, MAX_PAGE_CHARS + 1_000);
    return sendJson(res, 200, savePage(id, content, baseVersion));
  }
  throw new DomainError('ENDPOINT_NOT_FOUND');
}
