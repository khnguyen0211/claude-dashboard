// The Projects page (/manage/projects/) in a real browser on the real server and API (sandbox home, fake
// `claude`), in every state the owner can meet, at every width: layout rules (layout-audit.js, incl. the
// UI/UX checklist rules 10-12: cards line up, chips never wrap, the top bar stays one row), no console error,
// no failed request. Screenshots in test-output/ui/projects-*.png: LOOK at them (design-guidelines §7).
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

process.env.FAKE_CLAUDE_USAGE = [
  'Current session: 48% used · resets 1:50pm (Asia/Ho_Chi_Minh)',
  'Current week (all models): 91% used · resets Oct 24, 9am (Asia/Ho_Chi_Minh)',
].join('\n');

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const { projectSlug } = await import('../../src/infrastructure/claude-code/claude-project-dirs.ts');
const sessions = fakeSessionManager();
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: sessions });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true };

function folder(rel, branch) {
  const dir = path.join(sandbox.home, 'work', ...rel.split('/'));
  fs.mkdirSync(dir, { recursive: true });
  if (branch) {
    fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.git', 'HEAD'), `ref: refs/heads/${branch}\n`);
  }
  return dir;
}

function conversation(dir, at) {
  const slugDir = path.join(sandbox.live.dir, 'projects', projectSlug(dir));
  fs.mkdirSync(slugDir, { recursive: true });
  const file = path.join(slugDir, `${'c'.repeat(8)}-0000-4000-8000-${String(Date.parse(at)).slice(-12).padStart(12, '0')}.jsonl`);
  fs.writeFileSync(file, '{"type":"user"}\n{"type":"assistant"}\n');
  fs.utimesSync(file, new Date(at), new Date(at));
}

/** Six projects covering every card state: pinned, long name / folder / branch, running, never used, missing. */
async function seedProjects() {
  sandbox.seed([ACTIVE]);
  await app.get('/api/accounts/a/limits?fresh=1'); // remembered: the chip shows real figures
  const now = Date.now();
  const crm = folder('hiptech-crm', 'main');
  const web = folder('hiptech-crm/apps/web-client-with-a-long-folder-name');
  const add = async (dir, extra = {}) => (await app.post('/api/projects', { path: dir, ...extra })).body.id;
  await add(crm, { name: 'Claude dashboard', pinned: true });
  await add(web, { name: 'CRM · web client for the accounting department of Hiptech', pinned: true });
  fs.writeFileSync(path.join(crm, '.git', 'HEAD'), 'ref: refs/heads/feat/invoice-currency-fix-for-the-december-release\n');
  await add(folder('landing-2026', 'main'), { name: 'Landing 2026' });
  await add(folder('scripts'), { name: 'Scripts cá nhân' });
  const old = folder('old-prototype');
  await add(old, { name: 'Old prototype' });
  fs.rmSync(old, { recursive: true });
  conversation(crm, new Date(now - 30 * 60_000).toISOString());
  conversation(web, new Date(now - 26 * 3600_000).toISOString());
  conversation(path.join(sandbox.home, 'work', 'landing-2026'), '2026-10-01T08:00:00Z');
  sessions.processes = [claudeProcess(4100), claudeProcess(4101)];
  sessions.agents = [{ pid: 4100, cwd: crm, kind: 'interactive' }, { pid: 4101, cwd: path.join(crm, 'src'), kind: 'interactive' }];
}

/** `widths`: a scenario that only exists on some screens (e.g. a button hidden on phones by design). */
async function atEveryWidth(label, scenario, options = {}, widths = WIDTHS) {
  const failures = [];
  for (const size of widths) {
    const ui = await openPage(browser, { ...size, ...options });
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

async function loadPage(ui) {
  await ui.page.goto(`${base}/manage/projects/`);
  await ui.page.locator('.p-card:not(.is-ghost), .p-empty').first().waitFor();
  await ui.page.locator('#account-chip').waitFor();
  await ui.page.waitForLoadState('networkidle');
}

test('list: pinned first, long names / folders / branches, running sessions, a missing folder, the account chip', async () => {
  await seedProjects();
  await atEveryWidth('projects', loadPage);
});

test('light theme: same layout, readable glass', async () => {
  await atEveryWidth('projects-light', loadPage, { colorScheme: 'light' });
});

test('popups: add (folder inside a git repo), edit a missing project, Ctrl+K launcher, terminal setting', async () => {
  // A folder picked in the computer's dialog (phones paste it: the dialog would open on the computer)
  await atEveryWidth('projects-add', async (ui) => {
    await loadPage(ui);
    await ui.page.locator('#add-project').click();
    const apps = path.join(sandbox.home, 'work', 'hiptech-crm', 'apps');
    if (await ui.page.locator('#pf-path').isVisible()) await ui.page.locator('#pf-path').fill(apps);
    else {
      app.folderPicker.next = apps;
      await ui.page.locator('#pf-browse').click();
    }
    await ui.page.locator('#pf-status.ok').waitFor();
    await ui.page.locator('.pf-hint').waitFor();
  });
  await atEveryWidth('projects-edit-missing', async (ui) => {
    await loadPage(ui);
    await ui.page.locator('.p-card.is-missing [data-cmd="fix-path"]').click();
    await ui.page.locator('#project-form[open] #pf-remove').waitFor();
  });
  await atEveryWidth('projects-launcher', async (ui) => {
    await loadPage(ui);
    await ui.page.keyboard.press('Control+k');
    await ui.page.locator('#ql-input').fill('crm');
    await ui.page.locator('.ql-item').first().waitFor();
  });
  // The terminal setting button is hidden on phones on purpose: terminals only open on the computer
  await atEveryWidth(
    'projects-settings',
    async (ui) => {
      await loadPage(ui);
      await ui.page.locator('#settings').click();
      await ui.page.locator('#terminal-settings[open] .ts-choice[aria-checked="true"]').waitFor();
    },
    {},
    WIDTHS.filter((w) => w.width > 760),
  );
});

test('first visit: no project yet, folders Claude Code opened offered in one click', async () => {
  sandbox.seed([ACTIVE]);
  const state = JSON.parse(fs.readFileSync(sandbox.live.stateFile, 'utf8'));
  const dirs = [
    folder('hiptech-crm'),
    folder('landing-2026'),
    folder('a-very-long-folder-name-that-must-be-cut-nicely-on-a-phone/and/deeper'),
    folder('tsms/lotte/gems-service-tsms'),
    folder('tsms/schedule-service-tsms'),
  ];
  state.projects = Object.fromEntries(dirs.map((d) => [d, {}]));
  sandbox.writeFile(sandbox.live.stateFile, state);
  conversation(dirs[0], new Date(Date.now() - 3600_000).toISOString());
  await atEveryWidth('projects-empty', loadPage);
  // The add form before a folder is chosen: "Chọn thư mục…" (or the path box on phones) + the same short list
  await atEveryWidth('projects-add-start', async (ui) => {
    await loadPage(ui);
    await ui.page.locator('#empty-add').click();
    await ui.page.locator('#project-form[open] .fs-row').first().waitFor();
    await ui.page.locator('#project-form .fs-more summary').click();
  });
});

test('no account on the machine: a warning chip instead of figures', async () => {
  sandbox.seed([{ id: 'b', uuid: 'uuid-b', email: 'waiting@x.com' }]);
  await app.post('/api/projects', { path: folder('landing-2026') });
  await atEveryWidth('projects-no-account', loadPage);
});

test('loading (faded card shapes, never fake text) and a list that fails to load', async () => {
  await atEveryWidth('projects-loading', async (ui) => {
    let release;
    const held = new Promise((r) => (release = r));
    await ui.page.route('**/api/projects', async (route) => {
      await held;
      await route.continue();
    });
    await ui.page.goto(`${base}/manage/projects/`);
    await ui.page.locator('.p-card.is-ghost').first().waitFor();
    await ui.page.locator('#account-chip').waitFor();
    ui.release = release;
  });
  await atEveryWidth('projects-error', async (ui) => {
    await ui.page.route('**/api/projects', (route) => route.abort('connectionrefused'));
    await ui.page.goto(`${base}/manage/projects/`);
    await ui.page.locator('.p-error').waitFor();
    ui.errors.length = 0; // the refused request is the scenario
  });
});
