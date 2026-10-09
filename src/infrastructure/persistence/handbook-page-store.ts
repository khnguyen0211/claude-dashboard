// Handbook pages as Markdown files in one folder (tracked in git, editable in any editor or from
// the dashboard). Saves are optimistic: they carry the version the editor started from, so edits
// made elsewhere (editor, another tab) are never overwritten.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DomainError } from '../../domain/shared/domain-error.ts';
import {
  assertPageId,
  isPageId,
  newPageTitle,
  nextPageId,
  normalizePageContent,
  pageTitle,
  type HandbookPage,
  type HandbookPageSummary,
} from '../../domain/handbook/handbook-page.ts';
import { writeFileAtomic } from './json-file.ts';

const versionOf = (content: string) => crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);

export class HandbookPageStore {
  readonly #dir: string;

  constructor(dir: string) {
    this.#dir = dir;
  }

  list(): HandbookPageSummary[] {
    if (!fs.existsSync(this.#dir)) return [];
    return fs
      .readdirSync(this.#dir)
      .filter((f) => f.endsWith('.md') && isPageId(f.slice(0, -3)))
      .sort()
      .map((f) => {
        const id = f.slice(0, -3);
        return { id, title: pageTitle(fs.readFileSync(path.join(this.#dir, f), 'utf8'), id) };
      });
  }

  read(id: unknown): HandbookPage {
    const file = this.#file(id);
    if (!fs.existsSync(file)) throw new DomainError('PAGE_NOT_FOUND');
    const content = fs.readFileSync(file, 'utf8');
    return { id: id as string, title: pageTitle(content, id as string), content, version: versionOf(content) };
  }

  /** Saves only if the file still has `baseVersion`; otherwise PAGE_VERSION_CONFLICT (reload first). */
  save(id: unknown, content: unknown, baseVersion: unknown): HandbookPage {
    const text = normalizePageContent(content);
    if (this.read(id).version !== baseVersion) throw new DomainError('PAGE_VERSION_CONFLICT');
    writeFileAtomic(this.#file(id), text);
    return this.read(id);
  }

  create(title: unknown): HandbookPage {
    const clean = newPageTitle(title);
    const id = nextPageId(
      this.list().map((p) => p.id),
      clean,
    );
    if (fs.existsSync(this.#file(id))) throw new DomainError('PAGE_EXISTS');
    writeFileAtomic(this.#file(id), `# ${clean}\n\n`);
    return this.read(id);
  }

  #file(id: unknown): string {
    assertPageId(id);
    return path.join(this.#dir, `${id}.md`);
  }
}
