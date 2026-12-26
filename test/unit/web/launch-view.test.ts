// The "which account?" popup (plans/16 §4, row 11): order, what is chosen first, real figures only, and when the cache
// warning is worth the owner's attention.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AccountView, LimitsReading, ProjectView } from '../../../web/shared/api-types.ts';
import {
  cacheWarning,
  choiceNote,
  folderChoices,
  launchChoices,
  launchTitle,
  type LaunchQuestion,
} from '../../../web/launching/launch-view.ts';

const acc = (id: string, state: AccountView['state'], allowed = true) =>
  ({ id, email: `${id}@example.com`, state, allowedActions: allowed ? ['openProject'] : [] }) as unknown as AccountView;
const reading = (session: number, week: number) =>
  ({
    fetchedAt: '2026-12-25T03:05:00.000Z',
    limits: [
      { kind: 'session', percent: session },
      { kind: 'week', percent: week },
    ],
  }) as unknown as LimitsReading;
const ask = (mode: LaunchQuestion['mode'], lastAccountEmail: string | null = null): LaunchQuestion => ({
  project: { name: 'shop' },
  mode,
  lastAccountEmail,
});

test('the machine account comes first; who may not open a project is left out; figures only when they were read', () => {
  const list = launchChoices([acc('b', 'ready'), acc('a', 'active'), acc('out', 'disconnected', false)], { b: reading(5, 12) });
  assert.deepEqual(
    list.map((c) => [c.id, c.machine, c.session, c.week, c.readAt !== null]),
    [
      ['a', true, null, null, false],
      ['b', false, 5, 12, true],
    ],
  );
});

test('~/.claude signed in as an account the dashboard does not know: still the first choice, sent as "the machine\'s"', () => {
  const list = launchChoices([acc('b', 'ready')], {});
  assert.deepEqual(
    list.map((c) => [c.id, c.machine]),
    [
      [null, true],
      ['b', false],
    ],
  );
});

test('what is said under a name: in use on this machine, how many run', () => {
  const [machine, other] = launchChoices([acc('a', 'active'), acc('b', 'ready')], {});
  assert.ok(machine && other);
  assert.equal(choiceNote(machine, 0), 'Đang dùng cho cả máy');
  assert.equal(choiceNote(machine, 2), 'Đang dùng cho cả máy · 2 đang chạy');
  assert.equal(choiceNote(other, 1), '1 đang chạy');
  assert.equal(choiceNote(other, 0), '');
});

test("cache warning: never for a new conversation; when the account differs from the last one, or is another than the machine's", () => {
  const [a, b] = launchChoices([acc('a', 'active'), acc('b', 'ready')], {});
  assert.ok(a && b);
  assert.equal(cacheWarning(ask('new'), b), '');
  assert.equal(cacheWarning(ask('resume', 'b@example.com'), b), '');
  assert.match(cacheWarning(ask('resume', 'b@example.com'), a), /Lần trước mở bằng b@example\.com/);
  assert.equal(cacheWarning(ask('fork'), a), '', 'not known: the machine account is the usual one');
  assert.match(cacheWarning(ask('fork'), b), /của account khác.*Copy to/);
  assert.equal(launchTitle(ask('turn-branch')), 'Rẽ nhánh conversation · shop');
});

test('no project: the popup is named after the button; projects first, then folders Claude Code opened, each once', () => {
  assert.equal(launchTitle({ project: null, mode: 'new' }), 'Mở Claude');
  assert.equal(launchTitle({ project: null, mode: 'choose' }), 'Tiếp tục session');
  const project = (path: string, usable = true) =>
    ({ path, lastUsedAt: null, allowedActions: usable ? ['launch'] : ['edit'] }) as unknown as ProjectView;
  const list = folderChoices(
    [project('C:/work/shop'), project('C:/gone', false)],
    [
      { path: 'c:/work/SHOP', lastUsedAt: null },
      { path: 'C:/work/blog', lastUsedAt: null },
    ],
  );
  assert.deepEqual(
    list.map((c) => c.path),
    ['C:/work/shop', 'C:/work/blog'],
  );
});
