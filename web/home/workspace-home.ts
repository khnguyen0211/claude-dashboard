// <workspace-home>: the home page of "Lighthouse" (plan 12). Locked: the clock, "Unlock with Windows Hello" and the pages it can
// open, nothing about an account. Unlocked: the lamp of the lighthouse is lit and the cards of the day lie in front of the sea.
import { html, nothing, type TemplateResult } from 'lit';
import { tr } from '../shared/i18n.ts';
import { StoreController, type Store } from '../shared/store.ts';
import type { AccountRowContext } from '../accounts/components/account-row-context.ts';
import { AccountsView, type AccountsViewDeps } from '../accounts/components/accounts-view.ts';
import type { DashboardState } from '../accounts/dashboard-store.ts';
import type { ProjectsState, ProjectsStore } from '../projects/projects-store.ts';
import { icon } from '../manage/admin-icons.ts';
import type { AdminState, AdminStore } from '../manage/admin-store.ts';
import { recentRows } from '../manage/sessions-view.ts';
import { APPS, inUseCard, othersCard, recentCard } from './home-cards.ts';
import type { HomeSession } from './home-session.ts';
import './home-time.ts';

export interface WorkspaceHomeDeps extends AccountsViewDeps {
  readonly session: Store<HomeSession>;
  readonly projects: ProjectsStore;
  readonly admin: AdminStore;
  /** Windows Hello, then `target` ("/" = stay here). */
  readonly unlock: (target: string) => void;
}

/** As many conversations as the height leaves room for. */
const recentCount = (height = window.innerHeight): number => (height > 1000 ? 6 : height < 820 ? 4 : 5);

export class WorkspaceHome extends AccountsView<WorkspaceHomeDeps> {
  #session: StoreController<HomeSession> | null = null;
  #projects: StoreController<ProjectsState> | null = null;
  #admin: StoreController<AdminState> | null = null;

  protected override wire(deps: WorkspaceHomeDeps): void {
    super.wire(deps);
    this.#session = new StoreController(this, deps.session);
    this.#projects = new StoreController(this, deps.projects);
    this.#admin = new StoreController(this, deps.admin);
    window.addEventListener('resize', () => this.requestUpdate()); // more or fewer conversations
  }

  #locked(asking: boolean): TemplateResult {
    const { unlock } = this.deps;
    return html`<div class="enter" data-in>
      <button
        class="hello-key ${asking ? 'is-asking' : ''}"
        id="unlock"
        type="button"
        data-ledge
        data-perch
        ?disabled=${asking}
        @click=${() => unlock('/')}
      >
        <svg class="ic" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 11c0 3.5-1 6.5-2.5 9" />
          <path d="M8.5 7.5A5 5 0 0 1 17 11c0 2-.3 4-1 6" />
          <path d="M5.5 9.5A8 8 0 0 1 19 7" />
          <path d="M14 11c0 1.6-.2 3.2-.6 4.7" />
          <path d="M6 13.5c.3-2.6 2.6-4.5 5-4.5" />
        </svg>
        <span role="status"
          >${asking ? tr('Waiting for Windows Hello…', 'Đang chờ Windows Hello…') : tr('Unlock with Windows Hello', 'Mở khoá bằng Windows Hello')}</span
        >
      </button>
      ${
        asking
          ? html`<p class="hello-hint">
              ${tr('Its window may be behind the browser: look at the taskbar.', 'Cửa sổ có thể nằm sau trình duyệt: xem thanh taskbar.')}
            </p>`
          : html`<nav class="apps" aria-label="${tr('Unlock and open', 'Mở khoá và mở')}">
              ${APPS.map(
                (a) =>
                  html`<button class="app" id=${a.id} type="button" data-ledge @click=${() => unlock(a.href)}>
                    ${icon(a.icon)}<b>${a.name}</b>${icon('lock', 'end')}
                  </button>`,
              )}
            </nav>`
      }
    </div>`;
  }

  #cards(ctx: AccountRowContext): TemplateResult {
    const projects = this.#projects?.state.projects ?? null;
    const sessions = this.#admin?.state.sessions ?? new Map();
    const loads = [...sessions.values()];
    const loading = !projects || (projects.length > 0 && !sessions.size) || loads.some((s) => s.status === 'loading');
    const rows = projects ? recentRows(projects, sessions, recentCount()) : [];
    const running = loads.flatMap((s) => s.items).filter((c) => c.running).length;
    return html`<div class="quay">${inUseCard(ctx)}${othersCard(ctx)}${recentCard(rows.length || !loading ? rows : null, running)}</div>`;
  }

  protected override renderAccounts(state: DashboardState, ctx: AccountRowContext): TemplateResult {
    const lock = this.#session?.state.lock ?? 'checking';
    const open = lock === 'open';
    const active = state.accounts?.find((a) => a.state === 'active');
    return html`<lighthouse-scene view="page" data-decorative ?lit=${open} account=${(open && active?.id) || nothing}></lighthouse-scene>
      <div class="sky"><home-time></home-time>${lock === 'locked' || lock === 'asking' ? this.#locked(lock === 'asking') : nothing}</div>
      ${open ? this.#cards(ctx) : nothing}`;
  }
}

customElements.define('workspace-home', WorkspaceHome);
