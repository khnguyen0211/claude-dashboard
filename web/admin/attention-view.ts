// "Needs attention" of "Lighthouse" (plan 11): what the owner should act on, straight from states the API reports — a limit at
// 80% or more, an account without a working token, a project whose folder is gone. Each item leads to where it is fixed.
// Pure: no DOM, no Lit, unit-tested in Node (test/unit/web/admin-attention-view.test.ts).
import { WARN_AT, CRITICAL_AT, limitLabel, resetLabel } from '../shared/account-format.ts';
import type { AccountView, ProjectView, UsageLimitsReport } from '../shared/api-types.ts';
import { displayName } from '../dashboard/account-row-view.ts';
import { accountUrl, editProjectUrl } from './admin-urls.ts';
import { tr } from '../shared/i18n.ts';

export interface AttentionItem {
  readonly key: string;
  readonly level: 'warn' | 'bad';
  readonly icon: 'alert' | 'key' | 'folder';
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly href: string;
}

type AccountFacts = Pick<AccountView, 'id' | 'state' | 'displayName' | 'email'>;

export interface AttentionFacts {
  readonly accounts: readonly AccountFacts[] | null;
  readonly limits: ReadonlyMap<string, UsageLimitsReport>;
  readonly projects: readonly Pick<ProjectView, 'id' | 'state' | 'name' | 'path'>[] | null;
}

function loginItem(a: AccountFacts): AttentionItem | null {
  const base = { key: `login:${a.id}`, level: 'bad', icon: 'key', action: tr('Reconnect', 'Kết nối lại'), href: accountUrl(a.id) } as const;
  if (a.state === 'disconnected')
    return {
      ...base,
      title: tr(`${displayName(a)} is signed out`, `${displayName(a)} mất kết nối`),
      detail: tr('Token expired or signed out', 'Token hết hạn hoặc đã đăng xuất'),
    };
  if (a.state === 'mismatch')
    return {
      ...base,
      title: tr(`${displayName(a)} has the wrong account`, `${displayName(a)} sai account`),
      detail: tr('The token vault holds another account', 'Kho token đang đăng nhập một account khác'),
    };
  return null;
}

/** Worst first: what is broken, then the limits closest to running out. */
export function attentionItems({ accounts, limits, projects }: AttentionFacts, now = new Date()): AttentionItem[] {
  const broken: AttentionItem[] = [];
  const full: { readonly percent: number; readonly item: AttentionItem }[] = [];
  for (const a of accounts ?? []) {
    const login = loginItem(a);
    if (login) {
      broken.push(login);
      continue; // its last figures say nothing about a token that no longer works
    }
    for (const l of limits.get(a.id)?.limits ?? []) {
      if (l.percent < WARN_AT) continue;
      const reset = l.resetsAt
        ? tr(`Resets ${resetLabel(l.resetsAt, now)}`, `Reset ${resetLabel(l.resetsAt, now)}`)
        : l.resetsText
          ? tr(`Resets ${l.resetsText}`, `Reset ${l.resetsText}`)
          : '';
      const item: AttentionItem = {
        key: `limit:${a.id}:${l.kind}:${l.scope ?? ''}`,
        level: l.percent >= CRITICAL_AT ? 'bad' : 'warn',
        icon: 'alert',
        title: `${displayName(a)}: ${limitLabel(l)} ${l.percent}%`,
        detail: reset,
        action: tr('See account', 'Xem account'),
        href: accountUrl(a.id),
      };
      full.push({ percent: l.percent, item });
    }
  }
  for (const p of projects ?? []) {
    if (p.state !== 'missing') continue;
    broken.push({
      key: `folder:${p.id}`,
      level: 'bad',
      icon: 'folder',
      title: tr(`${p.name}: folder not found`, `${p.name}: không tìm thấy thư mục`),
      detail: p.path,
      action: tr('Fix path', 'Sửa đường dẫn'),
      href: editProjectUrl(p.id),
    });
  }
  return [...broken, ...full.sort((x, y) => y.percent - x.percent).map((f) => f.item)];
}
