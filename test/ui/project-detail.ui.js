// A project's page (/manage/projects/detail/?id=), "Cấu trúc" tab, in a real browser on the real server and API
// (sandbox home, a real git repo): layout at every width in every state, then real clicks (card name -> page,
// one launch button, open folders, view files, VS Code / Explorer, collapse). Screenshots: test-output/ui/detail-*.png.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer, waitFor } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer();
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true };
const README = ['# Claude Account Dashboard', '', 'Quản lý nhiều account Claude Code trên một máy.', '', '```powershell', 'npm start', '```'].join('\n');

/** A repo like this one: Claude Code setup, nested sources with long names, secrets / noise / ignored entries. */
function project(name = 'claude-account-dashboard', { readme = true, claude = true } = {}) {
  const dir = path.join(sandbox.home, 'work', name);
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  put('.gitignore', 'test-output/\n');
  if (claude) put('CLAUDE.md', '# CLAUDE.md\n\n@AGENTS.md\n');
  put('AGENTS.md', '# AGENTS.md\n');
  put('.claude/settings.json', '{ "hooks": {} }\n');
  for (const r of ['frontend', 'tests', 'claude-code-acl', 'switch-and-tokens']) put(`.claude/rules/${r}.md`, `# ${r}\n`);
  if (readme) put('README.md', README);
  put('package.json', '{\n  "name": "claude-account-dashboard",\n  "private": true\n}\n');
  put('src/composition-root.ts', `// ${'a very long comment line that must scroll sideways, never wrap the page '.repeat(4)}\nexport const x = 1;\n`);
  put('src/infrastructure/claude-code/a-really-long-adapter-file-name-for-the-anti-corruption-layer.ts', 'export {};\n');
  for (const d of ['application', 'domain', 'interfaces']) put(`src/${d}/index.ts`, '');
  put('package-lock.json', 'x'.repeat(210 * 1024));
  put('.env', 'TOKEN=secret');
  put('node_modules/lit/index.js', '');
  put('test-output/ui/a.png', '');
  execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
}

async function seed(options, folder = 'claude-account-dashboard') {
  sandbox.seed([ACTIVE]);
  return (await app.post('/api/projects', { path: project(folder, options), name: 'Claude dashboard', pinned: true })).body.id;
}

async function detail(ui, id) {
  await ui.page.goto(`${base}/manage/projects/detail/?id=${id}`);
  await ui.page.locator('.pd-head[data-project], .pd-head[role="alert"]').waitFor();
  await ui.page.locator('.node, .tree-note').first().waitFor();
  await ui.page.waitForLoadState('networkidle');
}

async function atEveryWidth(label, scenario) {
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, size);
    try {
      await scenario(ui);
      await ui.check(`${label}-${size.name}`);
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
}

test('first look: the name line, the folder root, folders first, README shown; secrets, noise and git-ignored never listed', async () => {
  const id = await seed();
  await atEveryWidth('detail', async (ui) => {
    await detail(ui, id);
    await ui.page.locator('.pd-file .code').waitFor();
    const names = await ui.page.locator('.node .nm').allTextContents();
    assert.deepEqual(names, ['.claude/', 'src/', '.gitignore', 'AGENTS.md', 'CLAUDE.md', 'package-lock.json', 'package.json', 'README.md']);
  });
});

test('deep folders, a long file name, a wide line; a file too large; no README; nothing to show first', async () => {
  const id = await seed();
  await atEveryWidth('detail-deep', async (ui) => {
    await detail(ui, id);
    for (const p of ['src', 'src/infrastructure', 'src/infrastructure/claude-code']) {
      await ui.page.locator(`.node[data-path="${p}"]`).click();
      await ui.page.locator(`.node[data-path="${p}"] .meta`, { hasText: 'mục' }).waitFor();
    }
    await ui.page.locator('.node[data-path="src/composition-root.ts"]').click();
    await ui.page.locator('.crumbs b', { hasText: 'composition-root.ts' }).waitFor();
    await ui.page.locator('.pd-file .code').waitFor();
  });
  await atEveryWidth('detail-large', async (ui) => {
    await detail(ui, id);
    await ui.page.locator('.node[data-path="package-lock.json"]').click();
    await ui.page.locator('.fstate', { hasText: 'File lớn' }).waitFor();
  });
  const noReadme = await seed({ readme: false }, 'no-readme');
  await atEveryWidth('detail-no-readme', async (ui) => {
    await detail(ui, noReadme); // CLAUDE.md is shown first instead
    await ui.page.locator('.crumbs b', { hasText: 'CLAUDE.md' }).waitFor();
  });
  const bare = await seed({ readme: false, claude: false }, 'bare-project');
  await atEveryWidth('detail-nothing-chosen', async (ui) => {
    await detail(ui, bare);
    await ui.page.locator('.pd-file .fstate', { hasText: 'Chọn một file' }).waitFor();
  });
});

test('loading (faded rows, never fake names) and a project no longer in the list', async () => {
  const id = await seed();
  await atEveryWidth('detail-loading', async (ui) => {
    await ui.page.route('**/api/projects/*/tree*', () => {}); // never answered: the tree keeps its faded rows
    await ui.page.goto(`${base}/manage/projects/detail/?id=${id}`);
    await ui.page.locator('.pd-head[data-project]').waitFor();
    await ui.page.locator('.tree-ghost').first().waitFor();
  });
  await atEveryWidth('detail-gone', async (ui) => {
    await ui.page.goto(`${base}/manage/projects/detail/?id=p-00000000`);
    await ui.page.locator('.pd-head[role="alert"]').waitFor();
    await ui.page.locator('.tree-note.is-error').waitFor();
    ui.errors.length = 0; // the 404 of the tree is the scenario
  });
});

test('clicks: card name opens the page; one launch button; folders open / collapse; VS Code / Explorer / copy path', async () => {
  const id = await seed();
  const ui = await openPage(browser, { width: 1366, height: 900 });
  try {
    await ui.page.goto(`${base}/manage/projects/`);
    await ui.page.locator(`.p-card[data-project="${id}"] .p-link`).click();
    await ui.page.waitForURL(`**/manage/projects/detail/?id=${id}`);
    await ui.page.locator('.crumbs b', { hasText: 'README.md' }).waitFor();
    await ui.page.locator('.pd-file .code', { hasText: 'Quản lý nhiều account Claude Code' }).waitFor(); // not the faded rows
    // The line under the top bar: the name only (no icon, no path), one button; the tree's root names the folder
    assert.equal(await ui.page.locator('.pd-head h1').innerText(), 'Claude dashboard');
    assert.equal(await ui.page.locator('.pd-head button').count(), 1);
    assert.equal(await ui.page.locator('.pd-root').innerText(), 'claude-account-dashboard');

    // Never used: "▶ Mở Claude" = a new conversation; once used: "▶ Tiếp tục", Shift + click = a new one
    const launched = app.opened.length;
    await ui.page.locator('.pd-launch[data-cmd="new"]', { hasText: 'Mở Claude' }).click();
    await waitFor(() => app.opened.length === launched + 1, 'a terminal opened');
    assert.equal(app.opened.at(-1).session.kind, 'new');
    await ui.page.reload();
    await ui.page.locator('.pd-launch[data-cmd="continue"]', { hasText: 'Tiếp tục' }).click({ modifiers: ['Shift'] });
    await waitFor(() => app.opened.length === launched + 2, 'a second terminal opened');
    assert.equal(app.opened.at(-1).session.kind, 'new');

    // What Claude Code reads is tagged in the tree itself (no chips)
    await ui.page.locator('.node[data-path=".claude"]').click();
    await ui.page.locator('.node[data-path=".claude/rules"]').click();
    await ui.page.locator('.node[data-path=".claude/rules/frontend.md"]').waitFor();
    assert.equal(await ui.page.locator('.cc-chip').count(), 0);
    await ui.page.locator('.node[data-path="CLAUDE.md"]').click();
    await ui.page.locator('.pd-file .code', { hasText: '@AGENTS.md' }).waitFor();

    const before = app.openedFiles.length;
    await ui.page.locator('[data-cmd="vscode"]').click();
    await ui.page.locator('#toast.show', { hasText: 'VS Code' }).waitFor();
    await ui.page.locator('.fhead [data-cmd="reveal"]').click();
    await waitFor(() => app.openedFiles.length === before + 2, 'the file shown in Explorer');
    await ui.page.locator('.pd-tools [data-cmd="explorer"]').click();
    await waitFor(() => app.openedFiles.length === before + 3, 'the folder opened in Explorer');
    const root = path.join(sandbox.home, 'work', 'claude-account-dashboard');
    assert.deepEqual(app.openedFiles.slice(-3), [
      { path: path.join(root, 'CLAUDE.md'), app: 'vscode' },
      { path: path.join(root, 'CLAUDE.md'), app: 'explorer' },
      { path: root, app: 'explorer' },
    ]);

    await ui.page.locator('#collapse-all').click();
    assert.equal(await ui.page.locator('.node[data-path=".claude/rules"]').count(), 0);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});
