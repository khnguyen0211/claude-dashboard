// What an account row shows, decided from the API's `state` and `allowedActions` only (plan 02 §3.3):
// the UI never re-derives the rules ("connected and not active…"). Pure, unit-tested in Node.
import { activationLabel, planLabel } from '../shared/account-format.ts';
import type { AccountAction, AccountState, AccountView } from '../shared/api-types.ts';

export const can = (a: Pick<AccountView, 'allowedActions'>, action: AccountAction): boolean => a.allowedActions.includes(action);

export interface Badge {
  readonly cls: 'active' | 'ok' | 'warn';
  readonly text: string;
  readonly title?: string;
}

const BADGES: { readonly [S in Exclude<AccountState, 'draft'>]: Badge } = {
  active: { cls: 'active', text: '● ĐANG DÙNG' },
  ready: { cls: 'ok', text: 'Sẵn sàng' },
  disconnected: { cls: 'warn', text: 'Mất kết nối' },
  mismatch: {
    cls: 'warn',
    text: 'Sai account',
    title: 'Kho token đang đăng nhập một account Claude khác. Bấm Kết nối lại và chọn đúng account.',
  },
};

export function badgeOf(a: Pick<AccountView, 'state'>): Badge {
  return a.state === 'draft' ? BADGES.disconnected : BADGES[a.state];
}

/** "Trạng thái" in the delete popup. */
export function stateText(a: Pick<AccountView, 'state'>): string {
  return a.state === 'active' || a.state === 'ready' ? 'Đang kết nối' : badgeOf(a).text;
}

/** Name shown everywhere: Claude display name, else email. */
export const displayName = (a: Pick<AccountView, 'displayName' | 'email'>): string => a.displayName || a.email || '—';

export function avatarLetter(a: Pick<AccountView, 'displayName' | 'email'>): string {
  return String(a.displayName || a.email || '?')
    .trim()
    .charAt(0)
    .toUpperCase();
}

/** "email · organization" (personal orgs are named "<email>'s Organization": skipped, still in details). */
export function subtitle(a: Pick<AccountView, 'email' | 'organizationName'>): string {
  const org = a.organizationName && !(a.email && a.organizationName.includes(a.email)) ? a.organizationName : '';
  return [a.email, org].filter(Boolean).join(' · ');
}

export type ProfileRow = readonly [label: string, value: string];

/** Profile rows of the expanded account (empty values left out). */
export function profileRows(a: AccountView): ProfileRow[] {
  const rows: Array<readonly [string, string | null | undefined]> = [
    ['Tên', a.displayName],
    ['Email', a.email],
    ['Gói', planLabel(a)],
    ['Tổ chức', a.organizationName],
    a.isActive ? ['Token', `${a.configDir} (đang dùng)`] : ['Kho token', a.vaultDir],
    ['Bắt đầu phiên lần cuối', activationLabel(a.lastActivation)],
  ];
  return rows.filter((r): r is ProfileRow => Boolean(r[1]));
}

/** Tooltip of "⚡ Bắt đầu phiên" (deliberately not "Activate": that reads as "make it the active account"). */
export function startWindowTitle(a: Pick<AccountView, 'lastActivation'>): string {
  const last = activationLabel(a.lastActivation);
  return `Gửi "Hi" bằng account này để phiên usage 5 giờ của nó bắt đầu chạy ngay (KHÔNG đổi account đang dùng)${last ? `. Lần cuối: ${last}` : ''}`;
}

/** Header line: which account the whole machine is using right now. */
export function activeSummary(accounts: readonly AccountView[]): { active: AccountView | null; total: string } {
  return { active: accounts.find((a) => a.state === 'active') ?? null, total: `${accounts.length} account đã kết nối` };
}
