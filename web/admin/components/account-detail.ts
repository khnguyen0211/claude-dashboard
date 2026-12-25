// The chosen account on the Accounts page of "Hải đăng" (plan 11): who it is and what can be done with it now, then titled sections
// — limits, how they filled up, working folder, token vault, and the dangerous ones last. Every button is a registered account
// command, shown only when the API allows it.
import { html, nothing, type TemplateResult } from 'lit';
import { activationLabel, planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { badgeOf, can, displayName, startWindowTitle, subtitle } from '../../dashboard/account-row-view.ts';
import type { AccountRowContext } from '../../dashboard/components/account-row-context.ts';
import { commandButton } from '../../dashboard/components/command-button.ts';
import { loginPanel } from '../../dashboard/components/login-panel.ts';
import { staleKey, workDir } from '../../dashboard/dashboard-store.ts';
import { icon } from '../admin-icons.ts';
import type { HistoryLoad } from '../admin-store.ts';
import type { ChartRange } from '../limit-chart-view.ts';
import { SWITCH_TITLE } from './account-table.ts';
import { limitBlocks } from './limit-parts.ts';
import { limitHistory } from './limit-history.ts';
import { tr } from '../../shared/i18n.ts';

export interface HistoryView {
  readonly load: HistoryLoad | undefined;
  readonly range: ChartRange;
  readonly choose: (range: ChartRange) => void;
}

const NOTES: Partial<Record<AccountView['state'], string>> = {
  disconnected: tr(
    'The token expired or was signed out. Reconnect with this same account to use it again.',
    'Token đã hết hạn hoặc đã đăng xuất. Kết nối lại bằng đúng account này để dùng tiếp.',
  ),
  mismatch: tr(
    'The token vault holds another Claude account. Reconnect and pick the right account.',
    'Kho token đang đăng nhập một account Claude khác. Kết nối lại và chọn đúng account.',
  ),
};

/** "● Đang dùng": the state of an account, a dot and a word. */
export const stateMark = (a: AccountView): TemplateResult => {
  const text = {
    active: tr('In use', 'Đang dùng'),
    ready: tr('Ready', 'Sẵn sàng'),
    disconnected: tr('Signed out', 'Mất kết nối'),
    mismatch: tr('Wrong account', 'Sai account'),
    draft: tr('Signed out', 'Mất kết nối'),
  }[a.state];
  return html`<span class="stt is-${a.state}" title=${badgeOf(a).title ?? nothing}><i></i>${text}</span>`;
};

const section = (title: string, note: string, body: unknown, name: string): TemplateResult =>
  html`<section class="set" data-section=${name}>
    <div>
      <h3>${title}</h3>
      <p>${note}</p>
    </div>
    <div class="set-body">${body}</div>
  </section>`;

function folder(): TemplateResult {
  return section(
    tr('Working folder', 'Thư mục làm việc'),
    tr('“Open Claude” and “Resume a session” open the terminal here.', '“Mở Claude” và “Tiếp tục session” mở terminal ở đây.'),
    html`<input
      id="cwd"
      class="mono"
      type="text"
      placeholder="${tr('Default: home', 'Mặc định: home')}"
      spellcheck="false"
      aria-label="${tr('Working folder', 'Thư mục làm việc')}"
      .value=${workDir.load()}
      @change=${(e: Event) => workDir.save((e.target as HTMLInputElement).value)}
    />`,
    'folder',
  );
}

function limits(ctx: AccountRowContext, a: AccountView, h: HistoryView): TemplateResult {
  const last = activationLabel(a.lastActivation);
  return html`${section(
    tr('Limits', 'Hạn mức'),
    tr('From /usage, claude.ai and other machines included.', 'Số của lệnh /usage, gồm cả claude.ai và máy khác.'),
    html`${limitBlocks(ctx.state.limits.get(a.id), ctx.state.stale.has(staleKey('limits', a.id)))}
    ${
      can(a, 'startUsageWindow')
        ? html`<div class="acts">
            ${commandButton(ctx, a, 'activate', html`${icon('bolt')}${tr('Start session', 'Bắt đầu phiên')}`, 'btn-activate', startWindowTitle(a))}
            ${last ? html`<small>${tr('Last started', 'Lần cuối')} ${last}</small>` : nothing}
          </div>`
        : nothing
    }`,
    'limits',
  )}
  ${section(tr('History', 'Lịch sử'), tr('How the limit filled up.', 'Hạn mức đã tăng thế nào.'), limitHistory(h.load, h.range, h.choose), 'history')}`;
}

/** The head and the sections of the chosen account. */
export function accountDetail(ctx: AccountRowContext, a: AccountView, history: HistoryView): TemplateResult {
  const note = NOTES[a.state];
  return html`<header class="hd" data-ledges="10">
      <div class="hd-who">
        <h2>${displayName(a)}</h2>
        <span title=${subtitle(a)}>${[a.email, planLabel(a)].filter(Boolean).join(' · ')}</span>
      </div>
      ${stateMark(a)}
      <div class="acts">
        ${commandButton(ctx, a, 'run', html`${icon('terminal')}${tr('Open Claude', 'Mở Claude')}`, 'primary')}
        ${commandButton(ctx, a, 'continue', html`${icon('play')}${tr('Resume a session', 'Tiếp tục session')}`)}
        ${commandButton(ctx, a, 'switch', html`${icon('swap')}${tr('Use this account', 'Dùng account này')}`, 'primary btn-switch', SWITCH_TITLE)}
        ${commandButton(ctx, a, 'login-web', html`${icon('key')}${tr('Reconnect', 'Kết nối lại')}`, 'primary')}
        ${commandButton(ctx, a, 'login-terminal', tr('In a terminal', 'Qua terminal'))}
      </div>
    </header>
    <div class="pb thin-scroll">
      ${note ? html`<p class="ad-note">${icon('alert')}${note}</p>` : nothing} ${loginPanel(a.id, ctx.state.logins.get(a.id), ctx.login)}
      ${can(a, 'readLimits') ? limits(ctx, a, history) : nothing} ${can(a, 'openTerminal') ? folder() : nothing}
      ${section(
        tr('Token vault', 'Kho token'),
        tr(
          "Where this account's token rests while another account is in use.",
          'Nơi token của account này nằm khi account khác đang được dùng.',
        ),
        html`<p class="fx">
          <code>${a.vaultDir}</code
          ><button
            class="icon-btn"
            type="button"
            data-cmd="copy"
            title="${tr('Copy path', 'Copy đường dẫn')}"
            aria-label="${tr('Copy path', 'Copy đường dẫn')}"
            @click=${() => ctx.copy(a.vaultDir)}
          >
            ${icon('copy')}
          </button>
        </p>`,
        'vault',
      )}
      ${
        can(a, 'logout') || can(a, 'remove')
          ? section(
              can(a, 'remove') ? tr('Sign out or remove', 'Đăng xuất hoặc xoá') : tr('Sign out', 'Đăng xuất'),
              can(a, 'remove')
                ? tr('Removing asks for Windows Hello.', 'Xoá cần Windows Hello.')
                : tr(
                    'The account stays in the list; reconnect to use it again.',
                    'Account vẫn ở trong danh sách, cần kết nối lại để dùng.',
                  ),
              html`<div class="acts">
                ${commandButton(ctx, a, 'logout', html`${icon('logout')}${tr('Sign out', 'Đăng xuất')}`)}
                ${commandButton(ctx, a, 'delete', html`${icon('x')}${tr('Remove account', 'Xoá account')}`, 'danger-ghost')}
              </div>`,
              'danger',
            )
          : nothing
      }
    </div>`;
}
