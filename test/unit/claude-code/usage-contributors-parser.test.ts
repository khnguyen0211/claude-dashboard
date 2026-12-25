// "What's contributing to your usage?" of `claude -p "/usage"`: real output of Claude Code 2.1.346
// (12/12/2026), only the folder name replaced.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUsageContributors } from '../../../src/infrastructure/claude-code/usage-contributors-parser.ts';

const SAMPLE = String.raw`You are currently using your subscription to power your Claude Code usage

Current session: 2% used · 11m of 5h · resets Dec 12, 8:40pm (Asia/Ho_Chi_Minh)
Current week (all models): 93% used · day 7 of 7 · resets Dec 13, 7am (Asia/Ho_Chi_Minh)

What's contributing to your usage?
Approximate · sessions on this machine only · shares overlap

Last 24h · 100 requests · 2 sessions
  80%  Start fresh when you switch tasks · run /clear
  23%  Turn off skills you don't use · 22k tokens per request
  Top MCP servers: playwright 4%

Last 7d · 9977 requests · 70 sessions
  81%  Start fresh when you switch tasks · run /clear
  21%  Trim ~\work\sample-app\AGENTS.md · 5k tokens per request
  Top skills: /ui-ux-pro-max 4%, /new-plan 3%
  Top subagents: general-purpose 8%, Explore 3%
  Top MCP servers: playwright 2%`;

test('every period with its requests, sessions, tips (word for word) and top lists', () => {
  const c = parseUsageContributors(SAMPLE);
  assert.equal(c?.note, 'Approximate · sessions on this machine only · shares overlap');
  assert.deepEqual(c?.periods, [
    {
      amount: 24,
      unit: 'hour',
      requests: 100,
      sessions: 2,
      tips: [
        { percent: 80, title: 'Start fresh when you switch tasks', detail: 'run /clear' },
        { percent: 23, title: "Turn off skills you don't use", detail: '22k tokens per request' },
      ],
      groups: [{ kind: 'mcp-server', label: 'MCP servers', shares: [{ name: 'playwright', percent: 4 }] }],
    },
    {
      amount: 7,
      unit: 'day',
      requests: 9977,
      sessions: 70,
      tips: [
        { percent: 81, title: 'Start fresh when you switch tasks', detail: 'run /clear' },
        { percent: 21, title: String.raw`Trim ~\work\sample-app\AGENTS.md`, detail: '5k tokens per request' },
      ],
      groups: [
        {
          kind: 'skill',
          label: 'skills',
          shares: [
            { name: '/ui-ux-pro-max', percent: 4 },
            { name: '/new-plan', percent: 3 },
          ],
        },
        {
          kind: 'subagent',
          label: 'subagents',
          shares: [
            { name: 'general-purpose', percent: 8 },
            { name: 'Explore', percent: 3 },
          ],
        },
        { kind: 'mcp-server', label: 'MCP servers', shares: [{ name: 'playwright', percent: 2 }] },
      ],
    },
  ]);
});

test('the older wording (2.1.290): a tip without a detail, thousands separators, one request', () => {
  const c = parseUsageContributors(`What's contributing to your limits usage?
Last 24h · 1,139 requests · 1 session
  60% of your usage was at >150k context
  Top plugins: my tool 7%`);
  assert.deepEqual(c?.periods[0], {
    amount: 24,
    unit: 'hour',
    requests: 1139,
    sessions: 1,
    tips: [{ percent: 60, title: 'of your usage was at >150k context', detail: null }],
    groups: [{ kind: 'other', label: 'plugins', shares: [{ name: 'my tool', percent: 7 }] }],
  });
});

test('no such part, an unreadable one, unknown lines: null or skipped, never an error', () => {
  assert.equal(parseUsageContributors(null), null);
  assert.equal(parseUsageContributors('Current session: 2% used'), null);
  assert.equal(parseUsageContributors("What's contributing to your usage?\nNothing yet"), null);
  const c = parseUsageContributors(
    "What's contributing to your usage?\nLast 7d · 5 requests · 1 session\n  Something new\n  Top skills: none",
  );
  assert.deepEqual([c?.periods[0]?.tips, c?.periods[0]?.groups], [[], []]);
});
