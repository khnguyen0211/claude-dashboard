// Rules of a handbook page (pure): its id (= file name without ".md"), title and new-page naming.
import { DomainError } from '../shared/domain-error.ts';
import { stripDiacritics } from '../shared/text.ts';

export const MAX_PAGE_CHARS = 200_000;
export const MAX_TITLE_CHARS = 120;
const PAGE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_SLUG_CHARS = 50;

export interface HandbookPageSummary {
  readonly id: string;
  readonly title: string;
}

export interface HandbookPage extends HandbookPageSummary {
  readonly content: string;
  /** Short content hash: a save must name the version it was edited from. */
  readonly version: string;
}

export const isPageId = (id: unknown): id is string => typeof id === 'string' && PAGE_ID.test(id);

/** Throws INVALID_PAGE_ID for anything that could escape the folder or is not a page name. */
export function assertPageId(id: unknown): asserts id is string {
  if (!isPageId(id)) throw new DomainError('INVALID_PAGE_ID');
}

/** Title = first "# " heading, otherwise the id. */
export function pageTitle(content: string, id: string): string {
  return /^#\s+(.+?)\s*$/m.exec(content)?.[1] ?? id;
}

/** "Mẹo dùng Git!" -> "meo-dung-git" (ASCII, safe as a file name). */
export function slugify(title: string): string {
  const slug = stripDiacritics(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_CHARS);
  return slug || 'trang';
}

/** Validated, trimmed title of a new page. */
export function newPageTitle(title: unknown): string {
  const clean = String(title ?? '').trim();
  if (!clean || clean.length > MAX_TITLE_CHARS) throw new DomainError('INVALID_PAGE_TITLE');
  return clean;
}

/** Id of a new page: numbered after the existing ones ("NN-<slug>") so it lists last. */
export function nextPageId(existingIds: readonly string[], title: string): string {
  const numbers = existingIds.map((id) => Number.parseInt(id, 10)).filter(Number.isFinite);
  const next = String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(2, '0');
  return `${next}-${slugify(title)}`;
}

/** Content to save (CRLF -> LF); INVALID_PAGE_CONTENT when not text or too long. */
export function normalizePageContent(content: unknown): string {
  if (typeof content !== 'string' || content.length > MAX_PAGE_CHARS) throw new DomainError('INVALID_PAGE_CONTENT');
  return content.replace(/\r\n/g, '\n');
}
