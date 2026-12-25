// The Projects page's buttons really work in a browser, end to end on the real server and API (sandbox home +
// fake `claude`, fake terminal that records what it would open): add from a suggestion, open Claude (new; to continue
// one the owner picks it on the project's page, decision 53), rename, remove with the two-step confirm, Ctrl+K, the
// terminal setting.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
const { projectSlug } = await import('../../src/infrastructure/claude-code/claude-project-dirs.ts');
const opened = [];
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ opened });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'active@x.com', active: true };
const SESSION = 'cccccccc-0000-4000-8000-000000000001';

function folder(name) {
  const dir = path.join(sandbox.home, 'work', name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** A conversation Claude Code wrote in `dir` (a user prompt and a reply: "continue" can resume it). */
function conversation(dir, id = SESSION) {
  const slugDir = path.join(sandbox.live.dir, 'projects', projectSlug(dir));
  fs.mkdirSync(slugDir, { recursive: true });
  fs.writeFileSync(path.join(slugDir, `${id}.jsonl`), '{"type":"user"}\n{"type":"assistant"}\n');
}

async function projectsPage(width = 1366) {
  const ui = await openPage(browser, { width, height: 900 });
  await ui.page.goto(`${base}/manage/projects/`);
  await ui.page.locator('tbody[data-project], .ad-first').first().waitFor();
  await ui.page.waitForLoadState('networkidle');
  return ui;
}

const toast = (ui, text) => ui.page.locator('#toast.show', { hasText: text }).waitFor();
const card = (ui, name) => ui.page.locator('tbody[data-project]', { has: ui.page.locator('.gr-name', { hasText: name }) });

test('first visit: add a folder Claude Code opened in one click, open Claude there, then its page lists what to continue', async () => {
  sandbox.seed([ACTIVE]);
  const crm = folder('hiptech-crm');
  const state = JSON.parse(fs.readFileSync(sandbox.live.stateFile, 'utf8'));
  state.projects = { [crm]: {} };
  sandbox.writeFile(sandbox.live.stateFile, state);
  const ui = await projectsPage();
  try {
    // "Thêm" on a suggestion: the form opens with the folder and the name it proposes
    await ui.page.locator('.ad-first .fs-row', { hasText: 'hiptech-crm' }).click();
    await ui.page.locator('#project-form[open] #pf-status.ok').waitFor();
    assert.equal(await ui.page.locator('#pf-name').inputValue(), 'hiptech-crm');
    await ui.page.locator('#pf-save').click();
    await toast(ui, 'Đã thêm hiptech-crm');
    await card(ui, 'hiptech-crm').waitFor();

    // Never used: "Mới" = a new session with a fresh id, in the folder, with the machine's account
    await card(ui, 'hiptech-crm').locator('[data-cmd="new"]').click();
    await toast(ui, 'Session mới · hiptech-crm · active@x.com');
    const first = opened.at(-1);
    assert.equal(first.cwd, crm);
    assert.equal(first.session.kind, 'new');
    assert.match(first.session.sessionId, /^[0-9a-f-]{36}$/);
    assert.equal(first.terminal, 'powershell');

    // Once Claude Code wrote a conversation there: no guessing "the latest" (decision 53) — the table lists them,
    // the project's name opens its page to pick from
    conversation(crm);
    await ui.page.reload();
    await card(ui, 'hiptech-crm').waitFor();
    await card(ui, 'hiptech-crm').locator('.gr-name').click();
    await ui.page.waitForURL(/\/manage\/projects\/detail\/\?id=/);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});

test("add with the computer's folder dialog: cancel changes nothing; a picked folder gets the alias the owner types", async () => {
  sandbox.seed([ACTIVE]);
  const dir = folder('tsms-prod');
  const ui = await projectsPage();
  try {
    await ui.page.locator('#empty-add').click();
    app.folderPicker.next = null; // the owner closes the dialog
    await ui.page.locator('#project-form[open] #pf-browse').click();
    await ui.page.locator('#pf-browse', { hasText: 'Chọn thư mục' }).waitFor();
    assert.equal(await ui.page.locator('#pf-name').count(), 0, 'nothing to name before a folder is chosen');

    app.folderPicker.next = dir;
    await ui.page.locator('#pf-browse').click();
    await ui.page.locator('#pf-status.ok').waitFor();
    await ui.page.locator('.pf-folder', { hasText: 'tsms-prod' }).waitFor();
    assert.equal(await ui.page.locator('#pf-name').inputValue(), 'tsms-prod', 'the folder name until the owner types one');
    await ui.page.locator('#pf-name').fill('TSMS · production');
    await ui.page.locator('#pf-save').click();
    await toast(ui, 'Đã thêm TSMS · production');
    const added = (await app.get('/api/projects')).body;
    assert.deepEqual(added.map((p) => [p.name, p.path]), [['TSMS · production', dir]]);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});

test('edit: rename and pin through ⋯, then remove from the list (asks twice, the folder stays)', async () => {
  sandbox.seed([ACTIVE]);
  const dir = folder('landing-2026');
  await app.post('/api/projects', { path: dir, name: 'Landing' });
  const ui = await projectsPage();
  try {
    await card(ui, 'Landing').locator('[data-cmd="edit"]').click();
    await ui.page.locator('#project-form[open] #pf-name').fill('Landing 2026');
    await ui.page.locator('#pf-pinned').check();
    await ui.page.locator('#pf-save').click();
    await toast(ui, 'Đã lưu Landing 2026');
    await card(ui, 'Landing 2026').waitFor();
    assert.equal((await app.get('/api/projects')).body[0].pinned, true);

    await card(ui, 'Landing 2026').locator('[data-cmd="edit"]').click();
    await ui.page.locator('#project-form[open] #pf-remove').click();
    await ui.page.locator('#pf-remove', { hasText: 'Bấm lần nữa để bỏ' }).waitFor();
    assert.equal((await app.get('/api/projects')).body.length, 1, 'the first click only asks');
    await ui.page.locator('#pf-remove').click();
    await toast(ui, 'Đã bỏ Landing 2026 khỏi danh sách');
    await ui.page.locator('.ad-first #empty-add').waitFor();
    assert.equal(fs.existsSync(dir), true, 'only the shortcut is removed');
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});

test('Ctrl+K: type without diacritics, Shift+Enter opens a new one, Enter the project page; the terminal setting is used', async () => {
  sandbox.seed([ACTIVE]);
  const dir = folder('scripts');
  await app.post('/api/projects', { path: dir, name: 'Scripts cá nhân' });
  const ui = await projectsPage();
  try {
    await ui.page.locator('#settings').click();
    await ui.page.locator('#settings-dialog[open] .ts-choice', { hasText: 'Windows Terminal' }).click();
    await toast(ui, 'Mở Claude Code bằng Windows Terminal');
    assert.equal((await app.get('/api/settings')).body.terminal, 'windows-terminal');
    await ui.page.locator('#settings-close').click();

    await ui.page.keyboard.press('Control+k');
    await ui.page.locator('#ql-input').fill('ca nhan');
    await ui.page.locator('.ql-item', { hasText: 'Scripts cá nhân' }).waitFor();
    await ui.page.keyboard.press('Shift+Enter');
    await toast(ui, 'Session mới · Scripts cá nhân');
    assert.equal(opened.at(-1).cwd, dir);
    assert.equal(opened.at(-1).terminal, 'windows-terminal');

    const before = opened.length;
    await ui.page.keyboard.press('Control+k');
    await ui.page.locator('#ql-input').fill('scripts');
    await ui.page.locator('.ql-item', { hasText: 'Scripts cá nhân' }).waitFor();
    await ui.page.keyboard.press('Enter');
    await ui.page.waitForURL(/\/manage\/projects\/detail\/\?id=/);
    assert.equal(opened.length, before, 'Enter opens the page, nothing is launched (decision 53)');
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
    await app.post('/api/settings', { terminal: 'powershell' });
  }
});

test('no account on the machine: opening with it is refused with the reason; a connected one opens side by side (plans/16)', async () => {
  sandbox.seed([{ id: 'b', uuid: 'uuid-b', email: 'waiting@x.com' }]);
  sandbox.writeFile(path.join(sandbox.vault('b').dir, '.merged-into-live.json'), {});
  await app.post('/api/projects', { path: folder('alone'), name: 'Alone' });
  const ui = await openPage(browser, { width: 1366, height: 900, allowHttpErrors: ['/launch'] });
  try {
    await ui.page.goto(`${base}/manage/projects/`);
    await ui.page.locator('.now.is-warn').waitFor();
    const before = opened.length;
    await card(ui, 'Alone').locator('[data-cmd="new"]').click();
    await ui.page.locator('#launch-dialog[open]').waitFor();
    await ui.page.keyboard.press('Enter');
    await toast(ui, 'Không mở được Alone');
    assert.equal(opened.length, before);
    await card(ui, 'Alone').locator('[data-cmd="new"]').click();
    await ui.page.locator('#launch-dialog[open] [data-account="b"]').click();
    await ui.page.locator('#la-open').click();
    await toast(ui, 'waiting@x.com');
    assert.equal(opened.at(-1).target.id, 'b');
  } finally {
    await ui.close();
  }
});
