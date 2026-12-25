// How the Conversations tab shows a conversation, decided from the API's ConversationView only (title by Claude
// Code's rule, state / allowedActions, real times). Groups by the day of the last activity: Today / Yesterday /
// This week / Older (removed mockup project-detail-v4). Pure: no DOM, no Lit, unit-tested in Node
// (test/unit/web/conversation-row-view.test.ts).
import type { ConversationView } from '../../shared/api-types.ts';
import { lastUsedLabel } from '../../shared/project-format.ts';
import { plural, tr } from '../../shared/i18n.ts';

export interface DayGroup {
  readonly label: string;
  readonly items: readonly ConversationView[];
}

const DAY_MS = 86_400_000;
const WEEKDAYS = tr('Sun Mon Tue Wed Thu Fri Sat', 'CN T2 T3 T4 T5 T6 T7').split(' ');
const pad = (n: number) => String(n).padStart(2, '0');
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days between the day of `iso` and today (0 = today); null when unknown. */
function daysAgo(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  return Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY_MS);
}

function groupLabel(iso: string | null, now: Date): string {
  const days = daysAgo(iso, now);
  if (days === null || days >= 7) return tr('Older', 'Cũ hơn');
  return days <= 0 ? tr('Today', 'Hôm nay') : days === 1 ? tr('Yesterday', 'Hôm qua') : tr('This week', 'Tuần này');
}

/** Consecutive conversations (the API sends the newest first) under their day label. */
export function dayGroups(items: readonly ConversationView[], now = new Date()): DayGroup[] {
  const groups: { label: string; items: ConversationView[] }[] = [];
  for (const item of items) {
    const label = groupLabel(item.lastActivityAt, now);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** The time of a row, short because its group names the day: "16:05" (today / yesterday), "T7 16:05", "18/10". */
export function rowTime(iso: string | null, now = new Date()): string {
  const days = daysAgo(iso, now);
  if (!iso || days === null) return '';
  const d = new Date(iso);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (days <= 1) return time;
  if (days < 7) return `${WEEKDAYS[d.getDay()]} ${time}`;
  return lastUsedLabel(iso, now) ?? '';
}

/** What the row and the pane are called: Claude Code's title, else why there is none. */
export function conversationLabel(c: Pick<ConversationView, 'title' | 'state'>): string {
  if (c.title) return c.title;
  return c.state === 'unreadable'
    ? tr('(Claude Code changed its format)', '(Claude Code đổi định dạng)')
    : tr('(no prompt)', '(không có prompt)');
}

/** One line under the title: time · N turns · ⎇ branch · sub-folder (only the facts there are). */
export function rowMeta(c: ConversationView, now = new Date()): string {
  const parts = [rowTime(c.lastActivityAt, now)];
  if (c.state === 'no-reply') parts.push(tr('no reply yet', 'chưa có trả lời'));
  else if (c.state !== 'unreadable') parts.push(tr(plural(c.turns, 'turn'), `${c.turns} lượt`));
  if (c.branch) parts.push(`⎇ ${c.branch}`);
  if (c.cwdRel) parts.push(c.cwdRel);
  return parts.filter(Boolean).join(' · ');
}

/** A small label when the conversation was held outside the terminal (VS Code, the desktop app). */
export const sourceLabel = (c: Pick<ConversationView, 'source'>): string | null =>
  c.source === 'vscode' ? 'VS Code' : c.source === 'desktop' ? 'Desktop' : null;

/** Rows that cannot be opened look faded (nothing to resume yet). */
export const isFaded = (c: Pick<ConversationView, 'state'>): boolean => c.state === 'no-reply';
