// The Projects page's account chip figures (web/projects/projects-store.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { machineAccount } from '../../../web/projects/projects-store.ts';

const limit = (kind: 'session' | 'week', percent: number, scope: string | null) => ({
  label: kind,
  kind,
  scope,
  percent,
  resetsText: null,
  resetsAt: null,
});

test('chip figures: first session and first week limit (the all-models week has a scope too), none when unread', () => {
  const reading = { fetchedAt: 'x', limits: [limit('session', 48, null), limit('week', 91, 'all models'), limit('week', 12, 'Opus')] };
  assert.deepEqual(machineAccount('a@x.com', reading), { email: 'a@x.com', session: 48, week: 91 });
  assert.deepEqual(machineAccount('a@x.com', undefined), { email: 'a@x.com', session: null, week: null });
});
