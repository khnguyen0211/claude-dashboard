// What an account row shows, decided from the API's `state` and `allowedActions` only (plan 02 §3.3):
// the UI never re-derives the rules ("connected and not active…"). Pure, unit-tested in Node.
import { activationLabel } from '../shared/account-format.ts';
import type { AccountAction, AccountState, AccountView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';

export const can = (a: Pick<AccountView, 'allowedActions'>, action: AccountAction): boolean => a.allowedActions.includes(action);

export interface Badge {
  readonly cls: 'active' | 'ok' | 'warn';
  readonly text: string;
  readonly title?: string;
}

/** The word for a state, everywhere. */
export const STATE_WORDS: Readonly<Record<AccountState, string>> = {
  active: tr('In use', 'Đang dùng'),
  ready: tr('Ready', 'Sẵn sàng'),
  disconnected: tr('Signed out', 'Mất kết nối'),
  mismatch: tr('Wrong account', 'Sai account'),
  draft: tr('Signed out', 'Mất kết nối'),
};

const BADGES: { readonly [S in Exclude<AccountState, 'draft'>]: Badge } = {
  active: { cls: 'active', text: tr('● IN USE', '● ĐANG DÙNG') },
  ready: { cls: 'ok', text: STATE_WORDS.ready },
  disconnected: { cls: 'warn', text: STATE_WORDS.disconnected },
  mismatch: {
    cls: 'warn',
    text: STATE_WORDS.mismatch,
    title: tr(
      'The token vault holds another Claude account. Press Reconnect and pick the right account.',
      'Kho token đang đăng nhập một account Claude khác. Bấm Kết nối lại và chọn đúng account.',
    ),
  },
};

export function badgeOf(a: Pick<AccountView, 'state'>): Badge {
  return a.state === 'draft' ? BADGES.disconnected : BADGES[a.state];
}

/** "State" in the delete popup. */
export function stateText(a: Pick<AccountView, 'state'>): string {
  return a.state === 'active' || a.state === 'ready' ? tr('Connected', 'Đang kết nối') : badgeOf(a).text;
}

/** Name shown everywhere: Claude display name, else email. */
export const displayName = (a: Pick<AccountView, 'displayName' | 'email'>): string => a.displayName || a.email || '—';

/** "email · organization" (personal orgs are named "<email>'s Organization": skipped, still in details). */
export function subtitle(a: Pick<AccountView, 'email' | 'organizationName'>): string {
  const org = a.organizationName && !(a.email && a.organizationName.includes(a.email)) ? a.organizationName : '';
  return [a.email, org].filter(Boolean).join(' · ');
}

/** A "label: value" line of the account details (profile block, delete popup). */
export type ProfileRow = readonly [label: string, value: string];

/** Tooltip of "⚡ Start session" (deliberately not "Activate": that reads as "make it the active account"). */
export function startWindowTitle(a: Pick<AccountView, 'lastActivation'>): string {
  const last = activationLabel(a.lastActivation);
  return tr(
    `Send "Hi" with this account so its 5-hour usage session starts now (does NOT change the account in use)${last ? tr(`. Last time: ${last}`, `. Lần cuối: ${last}`) : ''}`,
    `Gửi "Hi" bằng account này để phiên usage 5 giờ của nó bắt đầu chạy ngay (KHÔNG đổi account đang dùng)${last ? tr(`. Last time: ${last}`, `. Lần cuối: ${last}`) : ''}`,
  );
}
