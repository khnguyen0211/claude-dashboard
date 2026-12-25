// <project-memory-section>: projects whose accounts share <project>/.claude/memory, with a "Tắt" button
// each and "+ Bật cho dự án"; both open <project-memory-dialog>.
import { html, nothing, type TemplateResult } from 'lit';
import { folderName } from '../../shared/account-format.ts';
import type { ProjectMemoryOwnerView, ProjectMemoryStatus } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';
import { tr } from '../../shared/i18n.ts';

const FOLDER_ICON = html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
</svg>`;

export interface ProjectMemorySectionDeps {
  readonly store: DashboardStore;
  readonly onEnable: () => void;
  readonly onDisable: (root: string) => void;
}

/** One chip per account: is the folder trusted (required for the project setting to apply)? */
export function trustChips(accounts: readonly ProjectMemoryOwnerView[]): TemplateResult {
  return html`${accounts.map((a) =>
    a.trusted
      ? html`<span class="chip ok" title="${tr('This folder is trusted', 'Đã trust thư mục này')}">✓ ${a.email || a.id}</span>`
      : html`<span
          class="chip warn"
          title="${tr('The first time claude opens this project with this account it asks for trust: choose Yes', 'Lần đầu mở claude ở dự án này bằng account này sẽ hỏi trust — chọn Yes')}"
          >! ${a.email || a.id}${tr(': not trusted yet', ': chưa trust')}</span
        >`,
  )}`;
}

export class ProjectMemorySection extends WiredElement<ProjectMemorySectionDeps> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: ProjectMemorySectionDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #row(p: ProjectMemoryStatus): TemplateResult {
    return html`<div class="pm-row">
      <span class="folder" aria-hidden="true">${FOLDER_ICON}</span>
      <div class="pm-main">
        <div class="pm-name">${folderName(p.root)} ${p.isGitRepo ? html`<span class="tag">git</span>` : nothing}</div>
        <div class="pm-path">${p.root}</div>
        <div class="chips">${trustChips(p.accounts)}</div>
      </div>
      <span class="pm-side"
        >${p.sharedMemoryFiles} memory
        <button class="btn sm" data-pm-disable=${p.root} @click=${() => this.deps.onDisable(p.root)}>${tr('Turn off', 'Tắt')}</button></span
      >
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    let list: TemplateResult = html`<div class="sk" style="height:56px;margin:8px"></div>`;
    if (state.projectsError) list = html`<p class="empty">${tr('Error:', 'Lỗi:')} ${state.projectsError}</p>`;
    else if (state.projects?.enabled.length) list = html`${state.projects.enabled.map((p) => this.#row(p))}`;
    else if (state.projects)
      list = html`<p class="empty">
        ${tr('No project yet. Each account uses its own memory.', 'Chưa có dự án nào. Mỗi account đang dùng memory riêng.')}
      </p>`;
    return html`<div class="section-head rise" style="--i:7">
        <h2>
          ${tr('Memory shared by project', 'Memory dùng chung theo dự án')}
          <span
            class="info muted"
            title="${tr('Every account shares', 'Mọi account dùng chung')} <${tr('project', 'dự án')}>${tr('/.claude/memory (cmd, PowerShell, VS Code…) instead of its own memory.', '/.claude/memory (cmd, PowerShell, VS Code…) thay vì memory riêng từng account.')}"
            >ⓘ</span
          >
        </h2>
        <button id="pm-add" class="btn sm" type="button" @click=${() => this.deps.onEnable()}>
          ${tr('＋ Turn on for a project', '＋ Bật cho dự án')}
        </button>
      </div>
      <section id="pm-list" class="projects glass rise" style="--i:8">${list}</section>`;
  }
}

customElements.define('project-memory-section', ProjectMemorySection);
