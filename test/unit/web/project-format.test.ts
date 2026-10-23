// The Projects page's pure decisions (web/shared/project-format.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectView } from '../../../src/application/projects/project-queries.ts';
import { findProjects, initials, lastUsedLabel, launchedMessage, splitFolder } from '../../../web/shared/project-format.ts';

const view = (name: string, path: string, state: 'ready' | 'missing' = 'ready'): ProjectView => ({
  id: `p-${name.length}`,
  name,
  path,
  color: '#c96442',
  pinned: false,
  state,
  allowedActions: state === 'ready' ? ['launch', 'viewConversations', 'browseFiles', 'edit', 'remove'] : ['edit', 'remove'],
  branch: null,
  lastUsedAt: null,
  lastLaunch: null,
});

test('initials: first letters of two words, or the first two characters; diacritics dropped', () => {
  assert.deepEqual(['CRM · web', 'landing-2026', 'Dự án', 'x', 'scripts', '  '].map(initials), ['CW', 'L2', 'DA', 'X', 'SC', '?']);
});

test('last used: time today, "Hôm qua", day/month this year, full date before, null when never', () => {
  const now = new Date(2026, 9, 19, 16, 30);
  assert.equal(lastUsedLabel(new Date(2026, 9, 19, 16, 5).toISOString(), now), '16:05');
  assert.equal(lastUsedLabel(new Date(2026, 9, 18, 22, 40).toISOString(), now), 'Hôm qua 22:40');
  assert.equal(lastUsedLabel(new Date(2026, 9, 15, 9, 0).toISOString(), now), '15/10');
  assert.equal(lastUsedLabel(new Date(2025, 11, 31, 9, 0).toISOString(), now), '31/12/2025');
  assert.equal(lastUsedLabel(null, now), null);
});

test('quick launcher search: name start first, then name, then folder; no diacritics needed; ready projects only', () => {
  const list = [
    view('Landing 2026', 'C:\\work\\landing'),
    view('CRM · api', 'C:\\work\\hiptech-crm\\apps\\api'),
    view('Dự án cũ', 'D:\\old', 'missing'),
    view('Tools', 'C:\\work\\crm-tools'),
    view('Dự án mới', 'C:\\work\\new'),
  ];
  assert.deepEqual(
    findProjects(list, 'crm').map((p) => p.name),
    ['CRM · api', 'Tools'],
  );
  assert.deepEqual(
    findProjects(list, 'du an').map((p) => p.name),
    ['Dự án mới'],
    'the missing one cannot be opened',
  );
  assert.deepEqual(findProjects(list, '').length, 4);
  assert.deepEqual(findProjects(list, 'zzz'), []);
});

test('launch toast says what was opened and with which account', () => {
  assert.equal(launchedMessage({ name: 'CRM' }, { mode: 'resume', accountEmail: 'a@x.com' }), 'Tiếp tục conversation · CRM · a@x.com');
  assert.equal(launchedMessage({ name: 'CRM' }, { mode: 'fork', accountEmail: 'a@x.com' }), 'Bản sao conversation · CRM · a@x.com');
  assert.equal(launchedMessage({ name: 'CRM' }, { mode: 'new', accountEmail: 'a@x.com' }), 'Session mới · CRM · a@x.com');
});

test('a folder is shown as its name + where it is (either separator, trailing one ignored)', () => {
  assert.deepEqual(splitFolder(String.raw`C:\work\tsms-prod\ `.trim()), { name: 'tsms-prod', parent: String.raw`C:\work` });
  assert.deepEqual(splitFolder('/home/me/app'), { name: 'app', parent: '/home/me' });
  assert.deepEqual(splitFolder('app'), { name: 'app', parent: '' });
});
