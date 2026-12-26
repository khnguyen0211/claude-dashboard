// <admin-overview>: the first page of "Lighthouse" (plans 11, 12), what to know before starting to work: the account in use with its
// limits beside the lighthouse, what needs attention, the accounts to use next, the latest conversations of every project.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView, ConversationView, ProjectView } from '../../shared/api-types.ts';
import { planLabel } from '../../shared/account-format.ts';
import type { OpeningState, OpeningStore } from '../../launching/launching.ts';
import { StoreController } from '../../shared/store.ts';
import { can, displayName, subtitle } from '../../dashboard/account-row-view.ts';
import type { AccountRowContext } from '../../dashboard/components/account-row-context.ts';
import { AccountsView, type AccountsViewDeps } from '../../dashboard/components/accounts-view.ts';
import { commandButton } from '../../dashboard/components/command-button.ts';
import { staleKey, type DashboardState } from '../../dashboard/dashboard-store.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import { icon } from '../admin-icons.ts';
import type { AdminState, AdminStore } from '../admin-store.ts';
import { PAGES } from '../admin-urls.ts';
import { attentionItems } from '../attention-view.ts';
import { accountTable } from '../components/account-table.ts';
import { limitBlocks } from '../components/limit-parts.ts';
import { panel } from '../components/panel.ts';
import { ghostRows, sessionRows, sessionTable, visibleColumns } from '../components/session-table.ts';
import '../scene/lighthouse-scene.ts';
import { recentRows } from '../sessions-view.ts';
import { tr } from '../../shared/i18n.ts';

const RECENT = 8;

export interface OverviewDeps extends AccountsViewDeps {
  readonly projects: ProjectsStore;
  readonly admin: AdminStore;
  readonly openings: OpeningStore;
  readonly resume: (project: ProjectView, c: ConversationView) => void;
}

export class AdminOverview extends AccountsView<OverviewDeps> {
  #projects: StoreController<ProjectsState> | null = null;
  #admin: StoreController<AdminState> | null = null;
  #openings: StoreController<OpeningState> | null = null;

  protected override wire(deps: OverviewDeps): void {
    super.wire(deps);
    this.#projects = new StoreController(this, deps.projects);
    this.#admin = new StoreController(this, deps.admin);
    this.#openings = new StoreController(this, deps.openings);
    window.addEventListener('resize', () => this.requestUpdate()); // the table drops columns
  }

  #attention(state: DashboardState): TemplateResult {
    const projects = this.#projects?.state.projects ?? null;
    if (state.listError && !state.accounts) {
      return panel(
        tr('Needs attention', 'Cần chú ý'),
        html`<p class="empty" role="alert">
          ${tr('Could not load the accounts:', 'Không tải được danh sách account:')} ${state.listError}
        </p>`,
        { i: 1 },
      );
    }
    const items = attentionItems({ accounts: state.accounts, limits: state.limits, projects });
    const known = state.accounts && projects;
    const body = items.length
      ? html`<ul class="att">
          ${items.map(
            (t) =>
              html`<li class="is-${t.level}" data-attention=${t.key}>
                ${icon(t.icon)}<b>${t.title}</b><span title=${t.detail}>${t.detail}</span><a class="btn sm" href=${t.href}>${t.action}</a>
              </li>`,
          )}
        </ul>`
      : html`<p class="empty">
          ${known ? tr('Nothing. Every account and folder is fine.', 'Không có gì. Mọi account và thư mục đều ổn.') : tr('Checking…', 'Đang kiểm tra…')}
        </p>`;
    return panel(tr('Needs attention', 'Cần chú ý'), body, {
      i: 1,
      note: items.length ? tr(`${items.length} to look at`, `${items.length} việc`) : '',
      name: 'attention',
    });
  }

  /** The account in use beside the lighthouse: its lamp is lit as long as the machine has an account. */
  #current(state: DashboardState, ctx: AccountRowContext, a: AccountView | undefined): TemplateResult {
    const known = state.accounts !== null;
    return html`<section
      class="ad-panel cur ${a ? 'use' : ''}"
      data-in
      style="--i:0"
      data-account=${a?.id ?? nothing}
      aria-hidden=${known ? nothing : 'true'}
      aria-label="${tr('Account in use', 'Account đang dùng')}"
    >
      <lighthouse-scene view="band" data-arrive="lit" data-decorative ?lit=${Boolean(a)} account=${a?.id ?? nothing}></lighthouse-scene>
      <div class="cur-t">${a ? this.#account(state, ctx, a) : this.#noAccount(state)}</div>
    </section>`;
  }

  #account(state: DashboardState, ctx: AccountRowContext, a: AccountView): TemplateResult {
    return html`<div class="cur-id">
        <small>${tr('In use on this machine', 'Đang dùng cho cả máy')}</small><b>${displayName(a)}</b
        ><span title=${subtitle(a)}>${[a.email, planLabel(a)].filter(Boolean).join(' · ')}</span>
      </div>
      ${can(a, 'readLimits') ? limitBlocks(state.limits.get(a.id), state.stale.has(staleKey('limits', a.id))) : nothing}
      <div class="acts" data-ledges="9">
        ${commandButton(ctx, a, 'run', html`${icon('terminal')}${tr('Open Claude', 'Mở Claude')}`, 'primary')}
        ${commandButton(ctx, a, 'continue', html`${icon('play')}${tr('Resume a session', 'Tiếp tục session')}`)}
      </div>`;
  }

  #noAccount(state: DashboardState): TemplateResult {
    if (!state.accounts) {
      return html`<div class="cur-id">
          <small>${tr('In use on this machine', 'Đang dùng cho cả máy')}</small><span class="sk ghost-line"></span>
        </div>
        ${limitBlocks(undefined, false)}`;
    }
    return html`<div class="cur-id is-wide">
        <small>${tr('No account in use', 'Chưa có account nào đang dùng')}</small
        ><b>${tr('~/.claude is not signed in', '~/.claude chưa đăng nhập')}</b
        ><span
          >${state.accounts.length ? tr('Press “Use” on an account below.', 'Bấm “Dùng” ở một account bên dưới.') : tr('Connect the first account on the Accounts page.', 'Kết nối account đầu tiên ở trang Accounts.')}</span
        >
      </div>
      <div class="acts" data-ledges="9">
        <a class="btn primary" href=${PAGES.accounts}>${tr('Open Accounts', 'Mở trang Accounts')}</a>
      </div>`;
  }

  #others(state: DashboardState, ctx: AccountRowContext): TemplateResult {
    const others = state.accounts?.filter((a) => a.state !== 'active');
    const body = !others
      ? html`<table class="tb">
          <tbody>
            ${ghostRows(1, 3)}
          </tbody>
        </table>`
      : others.length
        ? accountTable(ctx, others)
        : html`<p class="empty">${tr('No other account yet.', 'Chưa có account nào khác.')}</p>`;
    return panel(tr('Other accounts', 'Account khác'), body, {
      i: 2,
      note: others?.length ? tr('pick one to use next', 'chọn để dùng tiếp') : '',
      right: html`<a class="lk" href=${PAGES.accounts}>${tr('Manage', 'Quản lý')}</a>`,
      name: 'accounts',
    });
  }

  #recent(): TemplateResult {
    const admin = this.#admin?.state;
    const projects = this.#projects?.state.projects ?? null;
    const columns = visibleColumns(['mark', 'title', 'project', 'branch', 'turns', 'time', 'act']);
    const o = { columns, opening: this.#openings?.state.opening ?? new Set<string>(), resume: this.deps.resume };
    const rows = projects && admin ? recentRows(projects, admin.sessions, RECENT) : [];
    const loading =
      !projects ||
      (projects.length > 0 && !admin?.sessions.size) ||
      [...(admin?.sessions.values() ?? [])].some((s) => s.status === 'loading');
    const running = projects && admin ? [...admin.sessions.values()].flatMap((s) => s.items).filter((c) => c.running).length : 0;
    const body =
      rows.length || loading
        ? sessionTable(
            html`<tbody>
              ${rows.length ? sessionRows(rows, o) : ghostRows(columns.length)}
            </tbody>`,
            o,
          )
        : html`<p class="empty">
            ${tr('No conversation yet.', 'Chưa có conversation nào.')}
            <a class="lk" href=${PAGES.projects}>${tr('Open Projects', 'Mở trang Projects')}</a>
          </p>`;
    return panel(tr('Recent conversations', 'Conversation gần đây'), body, {
      i: 3,
      note: running ? tr(`${running} running`, `${running} đang chạy`) : '',
      right: html`<a class="lk" href=${PAGES.projects}>${tr('All', 'Tất cả')}</a>`,
      name: 'recent',
      cls: 'after',
    });
  }

  protected override renderAccounts(state: DashboardState, ctx: AccountRowContext): TemplateResult {
    const active = state.accounts?.find((a) => a.state === 'active');
    return html`${this.#current(state, ctx, active)}
      <div class="trio">${this.#attention(state)} ${this.#others(state, ctx)}</div>
      ${this.#recent()}`;
  }
}

customElements.define('admin-overview', AdminOverview);
