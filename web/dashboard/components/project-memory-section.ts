// <project-memory-section>: projects whose accounts share <project>/.claude/memory, with a "Tắt" button
// each and "+ Bật cho dự án"; both open <project-memory-dialog>.
import { html, nothing, type TemplateResult } from 'lit';
import { folderName } from '../../shared/account-format.ts';
import type { ProjectMemoryOwnerView, ProjectMemoryStatus } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';

export interface ProjectMemorySectionDeps {
  readonly store: DashboardStore;
  readonly onEnable: () => void;
  readonly onDisable: (root: string) => void;
}

/** One chip per account: is the folder trusted (required for the project setting to apply)? */
export function trustChips(accounts: readonly ProjectMemoryOwnerView[]): TemplateResult {
  return html`${accounts.map((a) =>
    a.trusted
      ? html`<span class="chip ok" title="Đã trust thư mục này">✓ ${a.email || a.id}</span>`
      : html`<span class="chip warn" title="Lần đầu mở claude ở dự án này bằng account này sẽ hỏi trust — chọn Yes"
          >! ${a.email || a.id}: chưa trust</span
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
      <div class="pm-main">
        <div class="acc-name">${folderName(p.root)} ${p.isGitRepo ? html`<span class="tag">git</span>` : nothing}</div>
        <div class="acc-sub">${p.root}</div>
        <div class="chips">${trustChips(p.accounts)}</div>
      </div>
      <span class="muted pm-count">${p.sharedMemoryFiles} memory</span>
      <button class="btn" data-pm-disable=${p.root} @click=${() => this.deps.onDisable(p.root)}>Tắt</button>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    let list: TemplateResult | typeof nothing = nothing;
    if (state.projectsError) list = html`<p class="empty list-empty">Lỗi: ${state.projectsError}</p>`;
    else if (state.projects?.enabled.length) list = html`${state.projects.enabled.map((p) => this.#row(p))}`;
    else if (state.projects) list = html`<p class="empty list-empty">Chưa có dự án nào. Mỗi account đang dùng memory riêng.</p>`;
    return html`<div class="list-head">
        <div>
          <h2 class="section-title">Memory dùng chung theo dự án</h2>
          <span class="muted"
            >Mọi account dùng chung <code>&lt;dự án&gt;/.claude/memory</code> — áp dụng cho cmd, PowerShell, VS Code…</span
          >
        </div>
        <button id="pm-add" class="btn primary" @click=${() => this.deps.onEnable()}>+ Bật cho dự án</button>
      </div>
      <div id="pm-list" class="acc-list">${list}</div>`;
  }
}

customElements.define('project-memory-section', ProjectMemorySection);
