import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionListHtml } from '../dashboard/switch-account-dialog.js';
import { renderAccountItem } from '../dashboard/account-list-renderer.js';

const session = (over) => ({ pid: 1, kind: 'interactive', name: 'proj-1', cwd: 'C:\\work\\proj', commandLine: 'claude', isAncestor: false, ...over });

test('lists every process with a readable kind, session name and folder', () => {
  const html = sessionListHtml([
    session(),
    session({ pid: 2, kind: 'chrome-bridge', name: null, cwd: null, commandLine: 'claude.exe --chrome-native-host' }),
    session({ pid: 3, kind: 'process', name: null, cwd: null, commandLine: 'claude.exe -p /usage' }),
  ]);
  assert.match(html, /Session · proj-1.*C:\\work\\proj/);
  assert.match(html, /Cầu nối Claude in Chrome.*--chrome-native-host/);
  assert.match(html, /Tiến trình Claude Code.*-p \/usage/);
});

test('flags the session this dashboard runs inside, and escapes everything', () => {
  const html = sessionListHtml([session({ isAncestor: true, name: '<img src=x>', cwd: 'C:\\"><script>' })]);
  assert.match(html, /chứa dashboard này/);
  assert.doesNotMatch(html, /<img|<script/);
});

test('says so when nothing runs', () => {
  assert.match(sessionListHtml([]), /Không có session Claude Code nào/);
});

test('an account whose vault holds another Claude account is shown as "Sai account", not as ready', () => {
  const html = renderAccountItem({ id: 'acc-1', email: 'x@a.com', connected: false, identityMismatch: true }, { open: false, loginPanelHtml: '' });
  assert.match(html, /Sai account/);
  assert.doesNotMatch(html, /data-act="switch"/);
});
