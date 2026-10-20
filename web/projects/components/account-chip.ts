// <account-chip>: which account every terminal opened from this page uses (the machine's account) and its last
// real /usage figures, so a launch never surprises (e.g. an account at 95% of its week). Links to Accounts,
// where the account is switched. Loading: a faded chip; no account: a warning chip.
import { html, nothing, type TemplateResult } from 'lit';
import { limitLevel } from '../../shared/account-format.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { MachineAccount, ProjectsState, ProjectsStore } from '../projects-store.ts';

const pct = (label: string, value: number | null): TemplateResult | typeof nothing =>
  value === null ? nothing : html`<span class="lbl">${label} </span><b class=${limitLevel(value).cls}>${Math.round(value)}%</b>`;

function title(a: MachineAccount): string {
  const figures = a.session === null && a.week === null ? 'chưa có số /usage' : `Phiên ${a.session ?? '—'}% · Tuần ${a.week ?? '—'}%`;
  return `Terminal mở từ trang này dùng ${a.email} (account đang dùng cho cả máy) · ${figures}. Bấm để sang Accounts.`;
}

export class AccountChip extends WiredElement<{ store: ProjectsStore }> {
  #view: StoreController<ProjectsState> | null = null;

  protected override wire(deps: { store: ProjectsStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const a = state.account;
    if (a === undefined) return html`<span class="chip glass is-ghost" aria-hidden="true"><span class="sk ghost-line"></span></span>`;
    if (a === null) {
      return html`<a
        class="chip glass is-warn"
        href="/manage/"
        id="account-chip"
        title="~/.claude chưa đăng nhập account nào: chọn account ở trang Accounts"
      >
        <span class="dot warn"></span><span class="chip-text">Chưa có account</span></a
      >`;
    }
    const sep = a.session !== null && a.week !== null ? html`<span class="sep">·</span>` : nothing;
    const figures = a.session !== null || a.week !== null;
    return html`<a class="chip glass ${figures ? 'has-figures' : ''}" href="/manage/" id="account-chip" title=${title(a)}>
      <span class="dot"></span><span class="email one-line">${a.email}</span
      ><span class="initial" aria-hidden="true">${a.email.charAt(0).toUpperCase()}</span>
      <span class="pct">${pct('Phiên', a.session)}${sep}${pct('Tuần', a.week)}</span>
    </a>`;
  }
}

customElements.define('account-chip', AccountChip);
