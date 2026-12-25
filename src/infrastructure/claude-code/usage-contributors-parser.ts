// Parses the "What's contributing to your usage?" part of Claude Code's `/usage` text. Pure, no I/O.
// Display only: the format is not documented, so an unknown line is skipped and a missing part is null.
// Claude's own sentences (tips) are kept word for word; nothing is estimated or summed here.
// Example (Claude Code 2.1.346, 12/12/2026):
//   What's contributing to your usage?
//   Approximate · sessions on this machine only · shares overlap
//
//   Last 24h · 100 requests · 2 sessions
//     80%  Start fresh when you switch tasks · run /clear
//     Top MCP servers: playwright 4%
import type { UsageContributors, UsagePeriod, UsageShare, UsageShareGroup, UsageTip } from '../../application/ports/usage-sources.ts';

const HEADING_RE = /^What's contributing to /i;
const PERIOD_RE = /^Last (\d+)(h|d)\s*·\s*([\d,]+) requests?\s*·\s*([\d,]+) sessions?$/i;
const TIP_RE = /^(\d+(?:\.\d+)?)%\s+(.+)$/;
const TOP_RE = /^Top ([^:]+):\s*(.+)$/;
const SHARE_RE = /(\S.*?)\s+(\d+(?:\.\d+)?)%(?:,\s*|$)/g;

const toNumber = (text = ''): number => Number(text.replaceAll(',', ''));

function groupKind(label: string): UsageShareGroup['kind'] {
  if (/^skills$/i.test(label)) return 'skill';
  if (/^subagents$/i.test(label)) return 'subagent';
  if (/^MCP servers$/i.test(label)) return 'mcp-server';
  return 'other';
}

/** "80%  Start fresh when you switch tasks · run /clear" -> percent, what it is about, what to do. */
function parseTip(line: string): UsageTip | null {
  const m = TIP_RE.exec(line);
  if (!m) return null;
  const [title = '', ...rest] = (m[2] ?? '').split(' · ');
  return { percent: Number(m[1]), title, detail: rest.length ? rest.join(' · ') : null };
}

/** "Top skills: /ui-ux-pro-max 4%, /new-plan 3%" -> its named shares. */
function parseTop(line: string): UsageShareGroup | null {
  const m = TOP_RE.exec(line);
  if (!m) return null;
  const [, label = '', list = ''] = m;
  const shares: UsageShare[] = [...list.matchAll(SHARE_RE)].map(([, name = '', percent]) => ({ name, percent: Number(percent) }));
  return shares.length ? { kind: groupKind(label), label, shares } : null;
}

/** null when `/usage` printed no such part (or none of its periods could be read). */
export function parseUsageContributors(text: string | null | undefined): UsageContributors | null {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const heading = lines.findIndex((l) => HEADING_RE.test(l));
  if (heading < 0) return null;
  const periods: (UsagePeriod & { tips: UsageTip[]; groups: UsageShareGroup[] })[] = [];
  const notes: string[] = [];
  for (const line of lines.slice(heading + 1)) {
    if (!line) continue;
    const m = PERIOD_RE.exec(line);
    if (m) {
      const unit = m[2]?.toLowerCase() === 'h' ? 'hour' : 'day';
      periods.push({ amount: Number(m[1]), unit, requests: toNumber(m[3]), sessions: toNumber(m[4]), tips: [], groups: [] });
      continue;
    }
    const period = periods.at(-1);
    if (!period) {
      notes.push(line); // between the heading and the first period: Claude's caveat
      continue;
    }
    const tip = parseTip(line);
    const group = tip ? null : parseTop(line);
    if (tip) period.tips.push(tip);
    if (group) period.groups.push(group);
  }
  return periods.length ? { note: notes.join(' '), periods } : null;
}
