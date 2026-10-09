// Personal Claude Code handbook: one Markdown file per page in handbook/ (tracked in git,
// editable in any editor or from the dashboard). Page id = file name without ".md".
// Saves carry the version the editor started from, so edits made elsewhere are never overwritten.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { HANDBOOK_DIR } from '../app-paths.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

export const MAX_PAGE_CHARS = 200_000;
const PAGE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

const versionOf = (content) => crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);

function pageFile(dir, id) {
  if (typeof id !== 'string' || !PAGE_ID.test(id)) throw new DomainError('INVALID_PAGE_ID');
  return path.join(dir, `${id}.md`);
}

/** Title = first "# " heading, otherwise the id. */
export function pageTitle(content, id) {
  const m = content.match(/^#\s+(.+?)\s*$/m);
  return m ? m[1] : id;
}

/** "Mẹo dùng Git!" -> "meo-dung-git" (ASCII, safe as a file name). */
export function slugify(title) {
  return String(title)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'trang';
}

export function listPages(dir = HANDBOOK_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md') && PAGE_ID.test(f.slice(0, -3)))
    .sort()
    .map((f) => {
      const id = f.slice(0, -3);
      return { id, title: pageTitle(fs.readFileSync(path.join(dir, f), 'utf8'), id) };
    });
}

export function readPage(id, dir = HANDBOOK_DIR) {
  const file = pageFile(dir, id);
  if (!fs.existsSync(file)) throw new DomainError('PAGE_NOT_FOUND');
  const content = fs.readFileSync(file, 'utf8');
  return { id, title: pageTitle(content, id), content, version: versionOf(content) };
}

function writeAtomic(file, content) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
}

/** Save only if the file still has `baseVersion`; otherwise the caller must reload. */
export function savePage(id, content, baseVersion, dir = HANDBOOK_DIR) {
  if (typeof content !== 'string' || content.length > MAX_PAGE_CHARS) throw new DomainError('INVALID_PAGE_CONTENT');
  const current = readPage(id, dir);
  if (current.version !== baseVersion) {
    throw new DomainError('PAGE_VERSION_CONFLICT');
  }
  writeAtomic(pageFile(dir, id), content.replace(/\r\n/g, '\n'));
  return readPage(id, dir);
}

/** New page "<NN>-<slug>.md", numbered after the existing pages so it lists last. */
export function createPage(title, dir = HANDBOOK_DIR) {
  const clean = String(title ?? '').trim();
  if (!clean || clean.length > 120) throw new DomainError('INVALID_PAGE_TITLE');
  fs.mkdirSync(dir, { recursive: true });
  const numbers = listPages(dir).map((p) => Number.parseInt(p.id, 10)).filter(Number.isFinite);
  const next = String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(2, '0');
  const id = `${next}-${slugify(clean)}`;
  if (fs.existsSync(pageFile(dir, id))) throw new DomainError('PAGE_EXISTS');
  writeAtomic(pageFile(dir, id), `# ${clean}\n\n`);
  return readPage(id, dir);
}
