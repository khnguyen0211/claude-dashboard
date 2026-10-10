// The handbook page's reading and editing area: page list + table of contents, read mode (rendered
// Markdown with its widgets mounted) and edit mode (textarea + live preview). Pages are Markdown files
// in handbook/ on the server; the HTML comes from markdown-renderer.ts (every source text escaped).
import { esc } from '../shared/html-escape.ts';
import type { Toast } from '../shared/toast.ts';
import { errorMessage } from '../shared/toast.ts';
import type { HandbookApi, HandbookPage, HandbookPageSummary } from './handbook-api.ts';
import { renderMarkdown, type TocEntry } from './markdown-renderer.ts';
import { WIDGETS, type MountedWidget } from './widget-registry.ts';

const byId = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`handbook page is missing #${id}`);
  return el as T;
};

export class HandbookReader {
  readonly #handbook: HandbookApi;
  readonly #toast: Toast;
  pages: HandbookPageSummary[] = [];
  current: HandbookPage | null = null;
  editing = false;
  #widgets: MountedWidget[] = [];

  constructor(handbook: HandbookApi, toast: Toast) {
    this.#handbook = handbook;
    this.#toast = toast;
  }

  isDirty(): boolean {
    return this.editing && Boolean(this.current) && byId<HTMLTextAreaElement>('hb-source').value !== this.current?.content;
  }

  async open(id: string, { push = true, keepScroll = false }: { push?: boolean; keepScroll?: boolean } = {}): Promise<void> {
    if (this.isDirty() && !window.confirm('Bỏ các thay đổi chưa lưu?')) return;
    try {
      this.current = await this.#handbook.page(id);
    } catch (err) {
      if (!this.current) throw err; // first load: shown by showLoadError
      this.#toast(errorMessage(err));
      return;
    }
    if (push) history.pushState(null, '', `?p=${encodeURIComponent(id)}`);
    byId('hb-toolbar').hidden = false;
    this.setEditing(false);
    this.#renderArticle();
    if (keepScroll) return;
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }

  setEditing(on: boolean): void {
    this.editing = on;
    byId('hb-article').hidden = on;
    byId('hb-editor').hidden = !on;
    byId('hb-edit').hidden = on;
    byId('hb-cancel').hidden = !on;
    byId('hb-save').hidden = !on;
    if (on && this.current) {
      const source = byId<HTMLTextAreaElement>('hb-source');
      source.value = this.current.content;
      this.updatePreview();
      source.focus();
    }
  }

  updatePreview(): void {
    byId('hb-preview').innerHTML = renderMarkdown(byId<HTMLTextAreaElement>('hb-source').value).html;
  }

  async save(): Promise<void> {
    const page = this.current;
    if (!this.editing || !page) return;
    const button = byId<HTMLButtonElement>('hb-save');
    button.disabled = true;
    try {
      const saved = await this.#handbook.save(page.id, byId<HTMLTextAreaElement>('hb-source').value, page.version);
      this.current = saved;
      this.pages = this.pages.map((p) => (p.id === saved.id ? { id: p.id, title: saved.title } : p));
      this.setEditing(false);
      this.#renderArticle();
      this.#toast('Đã lưu');
    } catch (err) {
      this.#toast(errorMessage(err));
    } finally {
      button.disabled = false;
    }
  }

  renderNav(): void {
    byId('hb-pages').innerHTML = this.pages
      .map(
        (p) =>
          `<li><a href="?p=${encodeURIComponent(p.id)}" data-id="${esc(p.id)}"${p.id === this.current?.id ? ' aria-current="page"' : ''}>${esc(p.title)}</a></li>`,
      )
      .join('');
  }

  showEmpty(): void {
    byId('hb-article').innerHTML = '<p class="empty">Chưa có trang nào. Bấm “+ Trang mới”.</p>';
  }

  showLoadError(message: string): void {
    byId('hb-article').innerHTML = `<div class="callout warning"><p class="callout-title">Không tải được sổ tay</p>
    <p>${esc(message)}</p><p>Nếu vừa cập nhật code: dừng server rồi chạy lại <code>npm start</code>, sau đó tải lại trang (Ctrl+F5).</p></div>`;
  }

  #renderToc(toc: readonly TocEntry[]): void {
    const items = toc.filter((t) => t.level <= 3);
    byId('hb-toc').innerHTML = items.length
      ? `<p class="hb-toc-title">Trong trang này</p><ul>${items
          .map((t) => `<li class="lvl-${t.level}"><a href="#${t.id}">${esc(t.text.replace(/[`*]/g, ''))}</a></li>`)
          .join('')}</ul>`
      : '';
  }

  #renderArticle(): void {
    const page = this.current;
    if (!page) return;
    const { html, toc } = renderMarkdown(page.content);
    byId('hb-article').innerHTML = html;
    byId('hb-file').textContent = `handbook/${page.id}.md`;
    document.title = `${page.title} · Sổ tay Claude Code`;
    this.#renderToc(toc);
    this.renderNav();
    this.#mountWidgets();
  }

  #mountWidgets(): void {
    this.#widgets.forEach((w) => w.destroy());
    this.#widgets = [];
    for (const el of byId('hb-article').querySelectorAll<HTMLElement>('[data-widget]')) {
      const load = WIDGETS[el.dataset['widget'] ?? ''];
      if (!load) continue;
      load()
        .then((mount) => mount(el, { handbook: this.#handbook }))
        .then((w) => this.#widgets.push(w))
        .catch((err: unknown) => (el.textContent = `Không tải được thành phần: ${errorMessage(err)}`));
    }
  }
}
