// <admin-side>: the side menu of every page of "Hải đăng" (plans 11, 12) — logo (home page), the pages, at the bottom the account
// the whole machine uses with its two main limits and "Thu gọn menu". A number beside "Tổng quan" = how many things need attention. Under
// 1100px the menu is icons only, on phones a bar at the bottom (CSS).
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { can, displayName } from '../../dashboard/account-row-view.ts';
import { mainLimits } from '../../dashboard/components/limit-views.ts';
import { staleKey, type DashboardState, type DashboardStore } from '../../dashboard/dashboard-store.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import { icon, type IconName } from '../admin-icons.ts';
import { PAGES, PAGE_NAMES, accountUrl, type AdminPage } from '../admin-urls.ts';
import { attentionItems } from '../attention-view.ts';
import { foldMenu, menuFolded } from '../menu-fold.ts';
import { limitBar, plainPercent } from './limit-parts.ts';
import { tr } from '../../shared/i18n.ts';

const MENU: ReadonlyArray<readonly [AdminPage, IconName]> = [
  ['overview', 'home'],
  ['accounts', 'users'],
  ['projects', 'folder'],
  ['usage', 'chart'],
];

export interface AdminSideDeps {
  /** The page the document opens at. */
  readonly page: AdminPage;
  readonly accounts: DashboardStore;
  readonly projects: ProjectsStore;
}

export class AdminSide extends WiredElement<AdminSideDeps> {
  #accounts: StoreController<DashboardState> | null = null;
  #projects: StoreController<ProjectsState> | null = null;

  #page: AdminPage | null = null;

  /** Another page is shown in the same frame: only the marked item changes. */
  mark(page: AdminPage): void {
    this.#page = page;
    this.requestUpdate();
  }

  protected override wire(deps: AdminSideDeps): void {
    this.#page = deps.page;
    this.#accounts = new StoreController(this, deps.accounts);
    this.#projects = new StoreController(this, deps.projects);
  }

  #now(state: DashboardState): TemplateResult {
    if (!state.accounts) {
      return html`<div class="now" aria-hidden="true">
        <div><small>${tr('In use', 'Đang dùng')}</small><span class="sk ghost-line"></span></div>
      </div>`;
    }
    const a = state.accounts.find((x) => x.state === 'active');
    if (!a) {
      return html`<div class="now is-warn">
        <a href=${PAGES.accounts}
          ><small>${tr('No account in use', 'Chưa có account nào đang dùng')}</small
          ><b class="now-name">${tr('Choose an account', 'Chọn account')}</b
          ><span class="now-sub">${tr('~/.claude is not signed in', '~/.claude chưa đăng nhập')}</span></a
        >
      </div>`;
    }
    return html`<div class="now">
      <a href=${accountUrl(a.id)} title="${tr('See this account', 'Xem account này')}"
        ><small>${tr('In use', 'Đang dùng')}</small><b class="now-name">${displayName(a)}</b
        ><span class="now-sub">${a.email ?? ''}</span>${can(a, 'readLimits') ? this.#limits(state, a) : nothing}</a
      >
    </div>`;
  }

  #limits(state: DashboardState, a: AccountView): TemplateResult {
    const report = state.limits.get(a.id);
    const { session, week } = report ? mainLimits(report) : {};
    return html`<div class="nl ${state.stale.has(staleKey('limits', a.id)) ? 'is-stale' : ''}">
      <span>${tr('Session', 'Phiên')}</span>${limitBar(session)}${plainPercent(session)}
      <span>${tr('Week', 'Tuần')}</span>${limitBar(week)}${plainPercent(week)}
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#accounts?.state;
    if (!state) return nothing;
    const projects = this.#projects?.state.projects ?? null;
    const need = attentionItems({ accounts: state.accounts, limits: state.limits, projects }).length;
    const folded = menuFolded();
    return html`<aside class="ad-side thin-scroll">
      <a class="ad-brand" href="/" title="${tr('To the homepage', 'Về trang chủ')}"
        ><img class="ad-mark" src="/icons/app.svg" alt="" width="32" height="32" /><b>Workspace</b></a
      >
      <nav aria-label="${tr('Pages', 'Trang quản lý')}">
        ${MENU.map(
          ([page, ic]) =>
            html`<a
              href=${PAGES[page]}
              title=${PAGE_NAMES[page]}
              data-page=${page}
              aria-current=${page === this.#page ? 'page' : nothing}
              data-ledge=${page === this.#page ? 8 : nothing}
              >${icon(ic)}<span>${PAGE_NAMES[page]}</span>${page === 'overview' && need ? html`<em title="${need} ${tr('need attention', 'việc cần chú ý')}">${need}</em>` : nothing}</a
            >`,
        )}
      </nav>
      ${this.#now(state)}
      <button
        class="ad-fold"
        type="button"
        id="fold-menu"
        aria-expanded=${String(!folded)}
        title=${folded ? tr('Unfold menu', 'Mở rộng menu') : tr('Fold menu', 'Thu gọn menu')}
        aria-label=${folded ? tr('Unfold menu', 'Mở rộng menu') : tr('Fold menu', 'Thu gọn menu')}
        @click=${() => {
          foldMenu(!folded);
          this.requestUpdate();
        }}
      >
        ${icon('chevronLeft')}<span>${tr('Fold menu', 'Thu gọn menu')}</span>
      </button>
    </aside>`;
  }
}

customElements.define('admin-side', AdminSide);
