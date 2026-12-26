// The web login a page follows by asking every 2 s (web/dashboard/login-flows.ts), with a fake server and a fake clock: a
// cancel beats an answer on its way, one failed question is not a failed login, a login the server forgot is said to be over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardStore } from '../../../web/dashboard/dashboard-store.ts';
import { LoginFlows } from '../../../web/dashboard/login-flows.ts';

/** `answers`: what each question gets, in order (an Error = the question failed; the last one repeats). */
function setup(t, answers = [{ status: 'waiting', url: 'https://x/oauth' }]) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const store = createDashboardStore();
  const [toasts, done] = [[], []];
  let asked = 0;
  let hold = null;
  const api = {
    startLogin: async () => ({ status: 'waiting', url: null }),
    cancelLogin: async () => ({ ok: true }),
    loginStatus: async () => {
      const answer = answers[Math.min(asked++, answers.length - 1)];
      if (hold) await hold;
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  const flows = new LoginFlows({ api, store, toast: (text) => toasts.push(text), onDone: (id) => done.push(id) });
  const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
  return {
    flows, toasts, done, settle,
    asked: () => asked,
    panel: () => store.state.logins.get('a') ?? null,
    tick: async () => { t.mock.timers.tick(2000); await settle(); },
    /** The next answers wait until the returned function is called. */
    slow() { let go; hold = new Promise((resolve) => (go = resolve)); return () => { hold = null; go(); }; },
  };
}

test('B7: cancelled while a question is on its way: the panel stays away, nothing waits any more', async (t) => {
  for (const answer of [{ status: 'waiting', url: 'https://x/oauth' }, new Error('offline'), { status: 'success' }]) {
    const s = setup(t, [answer]);
    await s.flows.start('a', '');
    const go = s.slow();
    await s.tick();
    await s.flows.cancel('a');
    go();
    await s.settle();
    assert.deepEqual([s.panel(), s.flows.hasActive(), s.done, s.toasts], [null, false, [], []], JSON.stringify(answer));
    t.mock.timers.reset();
  }
});

test('B7: an answer for an older attempt does not touch the login started after it', async (t) => {
  const s = setup(t, [{ status: 'failed', error: 'old one' }, { status: 'waiting', url: 'https://x/2' }]);
  await s.flows.start('a', '');
  const go = s.slow();
  await s.tick();
  await s.flows.start('a', '');
  go();
  await s.settle();
  assert.equal(s.panel()?.status, 'waiting');
  await s.tick();
  assert.equal(s.panel()?.url, 'https://x/2');
});

test('B7: one or two failed questions are asked again; the third in a row says so', async (t) => {
  const down = new Error('Cannot reach the server');
  const s = setup(t, [down, down, { status: 'waiting', url: 'https://x/oauth' }, down, down, down]);
  await s.flows.start('a', '');
  for (let i = 0; i < 5; i++) {
    await s.tick();
    assert.equal(s.panel()?.status, 'waiting', `question ${i + 1}`);
  }
  await s.tick();
  assert.deepEqual(s.panel(), { status: 'failed', url: null, error: 'Cannot reach the server' });
  await s.tick();
  assert.equal(s.asked(), 6, 'no longer asked');
});

test('B7: the server does not know the login any more (it was restarted): "interrupted", not its internal word', async (t) => {
  const s = setup(t, [{ status: 'idle' }]);
  await s.flows.start('a', '');
  await s.tick();
  assert.equal(s.panel()?.status, 'failed');
  assert.match(s.panel().error, /bị ngắt/);
});

test('a finished login: its panel goes, the page is told; a failed one keeps the reason', async (t) => {
  const ok = setup(t, [{ status: 'success' }]);
  await ok.flows.start('a', '');
  await ok.tick();
  assert.deepEqual([ok.panel(), ok.done], [null, ['a']]);
  t.mock.timers.reset();
  const bad = setup(t, [{ status: 'failed', error: 'wrong account' }]);
  await bad.flows.start('a', '');
  await bad.tick();
  assert.equal(bad.panel().error, 'wrong account');
});
