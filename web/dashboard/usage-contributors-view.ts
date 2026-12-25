// How the "Đang ngốn hạn mức" section reads (pure, unit-tested in Node): period and group names in Vietnamese.
// The tips themselves stay in Claude's own words: they are its advice, and a new one needs no change here.
import type { UsageContributors, UsagePeriod, UsageShareGroup } from '../shared/api-types.ts';
import { plural, tr } from '../shared/i18n.ts';

const GROUP_NAMES: Readonly<Record<UsageShareGroup['kind'], string | null>> = {
  skill: 'Skill',
  subagent: 'Subagent',
  'mcp-server': 'MCP server',
  other: null,
};

/** "24 giờ qua", "7 ngày qua" */
export function periodLabel(p: Pick<UsagePeriod, 'amount' | 'unit'>): string {
  return tr(`last ${plural(p.amount, p.unit)}`, `${p.amount} ${p.unit === 'hour' ? 'giờ' : 'ngày'} qua`);
}

/** "9.977 request · 70 session" */
export function periodTotals(p: Pick<UsagePeriod, 'requests' | 'sessions'>): string {
  const grouped = String(p.requests).replace(/\B(?=(\d{3})+$)/g, tr(',', '.'));
  return tr(`${grouped} requests · ${plural(p.sessions, 'session')}`, `${grouped} request · ${p.sessions} session`);
}

/** "Skill", "Subagent"… (a group this page does not know keeps Claude's name). */
export function groupLabel(g: Pick<UsageShareGroup, 'kind' | 'label'>): string {
  return GROUP_NAMES[g.kind] ?? g.label;
}

/** The ⓘ of the section: what the percentages mean, then Claude's own caveat. */
export function contributorsInfo(c: UsageContributors | null): string {
  const about = tr(
    'From /usage: % = the share of usage each hint is about. An estimate, only sessions on this machine; the shares overlap, so they do not add up to 100%.',
    'Phân tích của lệnh /usage: % = phần usage liên quan tới từng gợi ý. Ước tính, chỉ gồm session trên máy này; các phần chồng nhau nên không cộng lại thành 100%.',
  );
  return c?.note ? tr(`${about} Word for word: ${c.note}`, `${about} Nguyên văn: ${c.note}`) : about;
}
