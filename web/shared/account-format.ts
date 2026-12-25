// Every "how a value reads" rule of the dashboard in one place (plan 02 §3.8): plan names, times,
// dates and token counts. Pure functions (no DOM, no Lit) so they are unit-tested in Node.
// Dates are formatted by hand: Intl vi-VN separators differ between Node and browsers, and "03-09"
// would be ambiguous (3 Sep vs 9 Mar).
import type { Activation, UsageLimit, WindowProgress } from './api-types.ts';
import { tr } from './i18n.ts';

const pad = (n: number): string => String(n).padStart(2, '0');
const DAY_MS = 86_400_000;

/** "PRO", "MAX 5x", "MAX 20x", "TEAM"… from the Claude profile. */
export function planLabel(a: { subscriptionType?: string | null; rateLimitTier?: string | null }): string {
  const plan = String(a.subscriptionType || '').toUpperCase();
  if (!plan) return '';
  const mult = String(a.rateLimitTier || '').match(/(\d+x)/i)?.[1];
  return plan === 'MAX' && mult ? `MAX ${mult}` : plan;
}

/** "13:29" */
export function clockTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "05/10/2026" */
export function formatDate(ts: number | string | Date): string {
  const d = new Date(ts);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "13:29 05/10/2026" */
export function formatDateTime(ts: number | string | Date): string {
  return `${clockTime(new Date(ts))} ${formatDate(ts)}`;
}

/** "08:57 hôm nay" / "08:57 · 05/10" for the last "Bắt đầu phiên". */
export function activationLabel(act: Pick<Activation, 'at'> | null | undefined, now = new Date()): string {
  if (!act?.at) return '';
  const d = new Date(act.at);
  if (d.toDateString() === now.toDateString()) return tr(`${clockTime(d)} today`, `${clockTime(d)} hôm nay`);
  return `${clockTime(d)} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** Reset instant -> "13:29 hôm nay" / "08:59 mai" / "08:59 · 07/10". */
export function resetLabel(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return tr(`${clockTime(d)} today`, `${clockTime(d)} hôm nay`);
  if (d.toDateString() === new Date(now.getTime() + DAY_MS).toDateString()) return tr(`${clockTime(d)} tomorrow`, `${clockTime(d)} mai`);
  return `${clockTime(d)} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** Live countdown to a reset Claude reported: "03:11:59", "3 ngày 21:59:59"; "" once it is reached. */
export function countdownLabel(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  let s = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  if (s <= 0) return '';
  const days = Math.floor(s / 86_400);
  s %= 86_400;
  const clock = `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return days ? tr(`${days}d ${clock}`, `${days} ngày ${clock}`) : clock;
}

/** "Phiên hiện tại", "Tuần · mọi model", "Tuần · Opus"… (unknown labels stay as Claude wrote them). */
export function limitLabel(l: Pick<UsageLimit, 'kind' | 'scope' | 'label'>): string {
  const scope = l.scope && (/^all models$/i.test(l.scope) ? tr('all models', 'mọi model') : l.scope);
  if (l.kind === 'session') return tr('Current session', 'Phiên hiện tại');
  if (l.kind === 'week') return scope ? tr(`Week · ${scope}`, `Tuần · ${scope}`) : tr('Week', 'Tuần');
  return l.label;
}

/** How far the window was when Claude reported it: "đã qua 0h11 / 5h", "ngày 7/7"; "" when not reported. */
export function progressLabel(p: WindowProgress | undefined): string {
  if (!p) return '';
  if (p.unit === 'day') return tr(`day ${p.elapsed}/${p.total}`, `ngày ${p.elapsed}/${p.total}`);
  return tr(
    `${Math.floor(p.elapsed / 60)}h${pad(p.elapsed % 60)} of ${p.total / 60}h passed`,
    `đã qua ${Math.floor(p.elapsed / 60)}h${pad(p.elapsed % 60)} / ${p.total / 60}h`,
  );
}

export type LimitLevel = { readonly cls: '' | 'lv-warn' | 'lv-critical'; readonly icon: string; readonly text: string };

export const WARN_AT = 80;
export const CRITICAL_AT = 95;

/** How close a limit is to running out. */
export function limitLevel(percent: number): LimitLevel {
  if (percent >= CRITICAL_AT) return { cls: 'lv-critical', icon: '⛔', text: tr('Nearly / already used up', 'Sắp/đã hết') };
  if (percent >= WARN_AT) return { cls: 'lv-warn', icon: '⚠', text: tr('Nearly used up', 'Gần hết') };
  return { cls: '', icon: '', text: '' };
}

/** 1234 -> "1.2K", 3_400_000 -> "3.4M", 1.5e9 -> "1.50B". */
export function formatTokens(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

/** "nguyen" folder name of a path (both separators). */
export function folderName(p: string): string {
  return p.split(/[\\/]/).filter(Boolean).pop() ?? p;
}
