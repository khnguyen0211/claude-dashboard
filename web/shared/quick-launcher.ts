// <quick-launcher>: Ctrl+K on every managed page — type a project's name (or folder, no diacritics needed),
// Enter = open the project's page (its conversations: pick the one to continue, decision 53), Shift+Enter = a new
// conversation (which account: `pickAccount`), ↑↓ to choose, Esc to close.
// The list is loaded when it opens (always current); only projects that can be opened are offered.
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from './api-client.ts';
import type { ProjectView } from './api-types.ts';
import { WiredElement } from './light-element.ts';
import { findProjects, initials, lastUsedLabel, launchedMessage, projectPageUrl } from './project-format.ts';
import { errorMessage, type Toast } from './toast.ts';
import { tr } from './i18n.ts';

export interface QuickLauncherDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  /** Which account a new conversation opens with: its id, null = the machine's, undefined = cancelled. */
  readonly pickAccount: (question: { project: ProjectView; mode: 'new' }) => Promise<string | null | undefined>;
  /** After a launch (the Projects page reloads its list). */
  readonly onLaunched?: () => void;
}

export class QuickLauncher extends WiredElement<QuickLauncherDeps> {
  #projects: ProjectView[] | null = null;
  #query = '';
  #selected = 0;
  #error = '';

  protected override wire(): void {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        void this.open();
      }
    });
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(): Promise<void> {
    if (this.isOpen()) return;
    this.#query = '';
    this.#selected = 0;
    this.#error = '';
    this.#projects = null;
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLInputElement>('#ql-input')?.focus();
    try {
      this.#projects = await this.deps.api.projects();
    } catch (err) {
      this.#error = errorMessage(err);
    }
    this.requestUpdate();
  }

  #matches(): ProjectView[] {
    return this.#projects ? findProjects(this.#projects, this.#query) : [];
  }

  #openPage(p: ProjectView): void {
    this.querySelector('dialog')?.close();
    location.href = projectPageUrl(p);
  }

  async #launchNew(p: ProjectView): Promise<void> {
    this.querySelector('dialog')?.close();
    try {
      const accountId = await this.deps.pickAccount({ project: p, mode: 'new' });
      if (accountId === undefined) return;
      const r = await this.deps.api.launchProject(p.id, { mode: 'new', accountId });
      this.deps.toast(launchedMessage(p, r));
      this.deps.onLaunched?.();
    } catch (err) {
      this.deps.toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
    }
  }

  #onKey(e: KeyboardEvent): void {
    const list = this.#matches();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      this.#selected = list.length ? (this.#selected + step + list.length) % list.length : 0;
      this.requestUpdate();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const p = list[this.#selected];
      if (p && e.shiftKey) void this.#launchNew(p);
      else if (p) this.#openPage(p);
    }
  }

  #results(): TemplateResult {
    if (this.#error) return html`<p class="ql-empty">${this.#error}</p>`;
    if (!this.#projects) return html`<p class="ql-empty">${tr('Loading…', 'Đang tải…')}</p>`;
    const list = this.#matches();
    if (!list.length) {
      return html`<p class="ql-empty">
        ${this.#projects.length ? tr('No project matches.', 'Không có project nào khớp.') : tr('No project yet.', 'Chưa có project nào.')}
        <a href="/manage/projects/">${tr('Manage projects', 'Quản lý projects')}</a>
      </p>`;
    }
    return html`<ul class="ql-list" role="listbox" aria-label="Projects">
      ${list.map(
        (p, i) =>
          html`<li
            class="ql-item"
            role="option"
            aria-selected=${String(i === this.#selected)}
            @mouseenter=${() => {
              this.#selected = i;
              this.requestUpdate();
            }}
            @click=${() => this.#openPage(p)}
          >
            <span class="p-icon sm" style="--pc:${p.color}" aria-hidden="true">${initials(p.name)}</span>
            <span class="ql-text"
              ><b class="one-line">${p.name}</b><span class="p-path one-line"><bdi>${p.path}</bdi></span></span
            >
            <span class="muted ql-when">${lastUsedLabel(p.lastUsedAt) ?? ''}</span>
          </li>`,
      )}
    </ul>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    return html`<dialog class="modal ql" id="quick-launcher" aria-label="${tr('Open a project', 'Mở nhanh project')}">
      <input
        id="ql-input"
        class="ql-input"
        type="text"
        placeholder="${tr('Open a project…', 'Mở project…')}"
        autocomplete="off"
        spellcheck="false"
        .value=${this.#query}
        @input=${(e: Event) => {
          this.#query = (e.target as HTMLInputElement).value;
          this.#selected = 0;
          this.requestUpdate();
        }}
        @keydown=${(e: KeyboardEvent) => this.#onKey(e)}
      />
      ${this.#results()}
      <div class="ql-foot">
        <span><kbd>Enter</kbd> ${tr('Open a project', 'Mở project')}</span><span><kbd>Shift Enter</kbd> ${tr('New', 'Mới')}</span
        ><span><kbd>Esc</kbd> ${tr('Close', 'Đóng')}</span>
      </div>
    </dialog>`;
  }
}

customElements.define('quick-launcher', QuickLauncher);
