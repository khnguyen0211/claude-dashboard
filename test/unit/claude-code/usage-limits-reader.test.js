import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UsageLimitsReader } from '../../../src/infrastructure/claude-code/usage-limits-reader.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';

const USAGE = 'Current session: 6% used · resets Oct 6, 1:29pm (Asia/Ho_Chi_Minh)';
const account = { id: 'acc-1' };

function reader({ results, cacheMs = 90_000 }) {
  let now = Date.parse('2026-10-06T02:00:00Z');
  let calls = 0;
  const unexpected = [];
  const r = new UsageLimitsReader({
    cacheMs,
    logUnexpected: (err) => unexpected.push(err),
    now: () => now,
    readUsageText: async () => {
      const next = results[calls++];
      if (next instanceof Error) throw next;
      return next;
    },
  });
  return { r, unexpected, calls: () => calls, advance: (ms) => { now += ms; } };
}

test('caches a successful read, `fresh` bypasses the cache, expiry re-reads', async () => {
  const t = reader({ results: [USAGE, USAGE, USAGE] });
  const first = await t.r.read(account);
  assert.equal(first.limits[0].percent, 6);
  await t.r.read(account);
  assert.equal(t.calls(), 1);
  await t.r.read(account, { fresh: true });
  assert.equal(t.calls(), 2);
  t.advance(90_001);
  await t.r.read(account);
  assert.equal(t.calls(), 3);
});

test('errors are returned but NOT cached (a "switch in progress" must not stick for 90s)', async () => {
  const t = reader({ results: [new DomainError('SWITCH_IN_PROGRESS'), USAGE] });
  const failed = await t.r.read(account);
  assert.deepEqual([failed.error, failed.code, failed.limits], ['Accounts are being switched, try again in a few seconds.', 'SWITCH_IN_PROGRESS', []]);
  assert.deepEqual(t.unexpected, [], 'an expected failure is not logged as a bug');
  const ok = await t.r.read(account);
  assert.equal(ok.limits.length, 1);
  assert.equal(t.calls(), 2);
});

test('concurrent reads share one claude run; invalidate drops the cache', async () => {
  const t = reader({ results: [USAGE, USAGE] });
  const [a, b] = await Promise.all([t.r.read(account), t.r.read(account)]);
  assert.equal(a, b);
  assert.equal(t.calls(), 1);
  t.r.invalidate(account.id);
  await t.r.read(account);
  assert.equal(t.calls(), 2);
});

test("Claude's own error text is shown as is; a bug shows the generic message and is logged", async () => {
  const bug = new TypeError('x is undefined');
  const t = reader({ results: [new DomainError('CLAUDE_FAILED', { detail: 'Invalid API key · Please run /login' }), bug] });
  assert.equal((await t.r.read(account)).error, 'Invalid API key · Please run /login');
  const failed = await t.r.read(account);
  assert.deepEqual([failed.code, failed.error.startsWith('Internal error')], ['INTERNAL', true]);
  assert.deepEqual(t.unexpected, [bug]);
});
