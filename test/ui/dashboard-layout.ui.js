// The dashboard (/manage/) in a real browser, on the real server and API (sandbox home + fake
// `claude`), in every state the owner can meet, at every width: layout rules (layout-audit.js),
// no console error, no failed request. Screenshots land in test-output/ui/ for a human look.
// Why: a banner that only appears when Claude Code updates once shipped spanning the whole screen,
// because no test ever rendered it. Every conditional block must be rendered here at least once.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

process.env.FAKE_CLAUDE_VERSION = '9.9.9 (Claude Code)'; // newer than verified: a warning only, NO banner (owner: noise)
process.env.FAKE_CLAUDE_USAGE = [
  'Current session: 48% used · 4h 59m of 5h · resets 1:50pm (Asia/Ho_Chi_Minh)',
  'Current week (all models): 91% used · day 7 of 7 · resets Oct 14, 9am (Asia/Ho_Chi_Minh)',
  'Current week (Opus): 12% used · day 7 of 7 · resets Oct 14, 9am (Asia/Ho_Chi_Minh)',
  '',
  "What's contributing to your usage?",
  'Approximate · sessions on this machine only · shares overlap',
  '',
  'Last 24h · 100 requests · 2 sessions',
  '  80%  Start fresh when you switch tasks · run /clear',
  "  23%  Turn off skills you don't use · 22k tokens per request",
  '  Top MCP servers: playwright 4%',
  '',
  'Last 7d · 9977 requests · 70 sessions',
  '  81%  Start fresh when you switch tasks · run /clear',
  '  28%  Check which models your subagents use · share covers whole sessions, not only subagents',
  String.raw`  21%  Trim ~\work\a-project-with-a-rather-long-folder-name\sample-app\AGENTS.md · 5k tokens per request`,
  '  Top skills: /ui-ux-pro-max 4%, /new-plan 3%',
  '  Top subagents: general-purpose 8%, Explore 3%',
  '  Top MCP servers: playwright 2%, a-server-with-a-really-long-name-to-check-wrapping 1%',
].join('\n');

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100), claudeProcess(4200), claudeProcess(4300)]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const LONG = 'nguyen.van.a.very.long.email.address.for.testing.layout@a-really-long-company-domain.example.com';
const ACCOUNTS = {
  active: { id: 'a', uuid: 'uuid-a', email: 'an.nguyen.demo@example.com', active: true },
  ready: { id: 'b', uuid: 'uuid-b', email: 'binh.tran.demo@example.com' },
  long: { id: 'c', uuid: 'uuid-c-with-a-very-long-display-name-that-keeps-going-and-going', email: LONG },
  disconnected: { id: 'd', uuid: 'uuid-d', email: 'logged.out@x.com', loggedIn: false },
  mismatch: { id: 'e', uuid: 'uuid-e', email: 'expected@x.com', loginAs: 'uuid-z', loginEmail: 'someone.else@x.com' },
};

/** Token usage in the live config, so the usage panel of the active account has numbers. */
function seedTranscripts() {
  const dir = path.join(sandbox.live.dir, 'projects', 'C--work-demo');
  fs.mkdirSync(dir, { recursive: true });
  const line = (i) =>
    JSON.stringify({
      type: 'assistant',
      timestamp: new Date(Date.now() - i * 3_600_000).toISOString(),
      sessionId: 's1',
      requestId: `req_${i}`,
      message: { id: `msg_${i}`, model: i % 2 ? 'claude-opus-4' : 'claude-sonnet-4', usage: { input_tokens: 1200, output_tokens: 3400, cache_read_input_tokens: 56000 } },
    });
  fs.writeFileSync(path.join(dir, 's1.jsonl'), Array.from({ length: 40 }, (_, i) => line(i)).join('\n'));
}

/** A project with shared memory enabled through the real API (step-up accepted by the fake auth). */
async function enableProjectMemory(name) {
  const dir = path.join(sandbox.root, 'work', name);
  fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
  const r = await app.post('/api/memory-shares/enable', { path: dir, assertion: { ok: true } });
  if (r.status !== 200) throw new Error(`enable project memory: ${r.status} ${JSON.stringify(r.body)}`);
}

async function loadDashboard(ui) {
  await ui.page.goto(`${base}/manage/`);
  await ui.page.waitForLoadState('networkidle');
}

/** Rows expanded the way the app remembers them (localStorage "openAccounts"). */
const expanded = (ids) => ({ localStorage: { openAccounts: ids } });

/** Runs `scenario` at every width; collects every failure before failing. */
async function atEveryWidth(label, scenario, options = {}) {
  const failures = [];
  for (const size of WIDTHS) {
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

test('typical: active + ready account, limits, shared memory project; a version warning shows no banner', async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready]);
  seedTranscripts();
  await enableProjectMemory('claude-custom');
  await atEveryWidth('typical', async (ui) => {
    await loadDashboard(ui);
    await ui.page.locator('.hero .gauge').first().waitFor();
    assert.equal(await ui.page.locator('#compat-banner').count(), 0, 'warning-only report: no banner');
    // The 14-day chart is drawn, in either UI: today's bar paints (itself in "Bầu trời", its lit cells ::before in
    // "Bàn điều khiển"). A custom property chain once made the console's bars an empty box, which no layout rule saw.
    const painted = await ui.page.locator('.bars .bar.today').evaluate((bar) =>
      [getComputedStyle(bar), getComputedStyle(bar, '::before')].some(
        (s) => s.backgroundImage !== 'none' || !['transparent', 'rgba(0, 0, 0, 0)'].includes(s.backgroundColor),
      ),
    );
    assert.ok(painted, "today's bar of the 14-day chart is drawn");
    assert.deepEqual(await ui.page.locator('.hero .gauge-progress').allTextContents(), ['đã qua 4h59 / 5h', 'ngày 7/7']);
    assert.equal(await ui.page.locator('.acc-card .meter-sub', { hasText: 'đã qua 4h59 / 5h' }).count(), 1);
    assert.deepEqual(await ui.page.locator('.uc-period .chart-head b').allTextContents(), ['24 giờ qua', '7 ngày qua']);
    assert.equal(await ui.page.locator('.uc-tip').count(), 5);
  });
});

test('light theme (Windows set to light): same layout, readable glass', async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready, ACCOUNTS.mismatch]);
  seedTranscripts();
  await atEveryWidth('light', (ui) => loadDashboard(ui), { ...expanded(['b']), colorScheme: 'light' });
});

test('every account state expanded, long names, switch blocked banner', async () => {
  sandbox.seed(Object.values(ACCOUNTS));
  seedTranscripts();
  sandbox.writeFile(sandbox.vault('b').credentialsFile, { somethingNew: true }); // blocks the switch
  await enableProjectMemory('a-project-with-a-rather-long-folder-name-to-check-wrapping');
  await atEveryWidth(
    'all-states',
    async (ui) => {
      await loadDashboard(ui);
      await ui.page.locator('#compat-banner', { hasText: 'Switch đang bị khoá' }).waitFor(); // the switch IS locked
    },
    expanded(Object.values(ACCOUNTS).map((a) => a.id)),
  );
});

test('many accounts', async () => {
  sandbox.seed([ACCOUNTS.active, ...Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, uuid: `uuid-m${i}`, email: `account.${i}@example.com` }))]);
  await atEveryWidth('many', (ui) => loadDashboard(ui));
});

test('no active account: ~/.claude logged out, saved accounts waiting in their vaults', async () => {
  sandbox.seed([ACCOUNTS.ready, ACCOUNTS.disconnected]);
  await atEveryWidth('no-active', (ui) => loadDashboard(ui), expanded(['b']));
});

test('limits unreadable: Claude answers /usage with an error (hero and cards say so)', async () => {
  // Own ids: the server caches successful limits per account id for 90s (earlier scenarios used a, b)
  sandbox.seed([
    { id: 'la', uuid: 'uuid-la', email: 'active.fail@x.com', active: true },
    { id: 'lb', uuid: 'uuid-lb', email: 'ready.fail@x.com' },
  ]);
  process.env.FAKE_CLAUDE_FAIL = '1';
  try {
    await atEveryWidth(
      'limits-error',
      async (ui) => {
        await loadDashboard(ui);
        assert.equal(await ui.page.locator('.usage-contributors').count(), 0, 'the hero says why; no empty section');
      },
      expanded(['lb']),
    );
  } finally {
    delete process.env.FAKE_CLAUDE_FAIL;
  }
});

test('first load: skeletons while the account list is on its way', async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready]);
  await atEveryWidth('loading', async (ui) => {
    await ui.page.route('**/api/accounts', () => {}); // never answered: the page stays in its loading state
    await ui.page.goto(`${base}/manage/`);
    await ui.page.locator('.hero .sk').first().waitFor();
  });
});

/** Limits and token usage requests left unanswered: the page shows what it has while they are on their way. */
const holdFigures = (ui) => ui.page.route(/\/api\/accounts\/[^/]+\/(limits|usage)/, () => {});

test('figures on their way, first visit: real shapes, faded (rings, meters, chart), never a made-up number', async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready]);
  await atEveryWidth('figures-loading', async (ui) => {
    await holdFigures(ui);
    await ui.page.goto(`${base}/manage/`);
    await ui.page.locator('.hero .gauge.is-ghost').first().waitFor();
    await ui.page.locator('.usage .bar.is-ghost').first().waitFor();
    await ui.page.locator('.usage-contributors .share.is-ghost').first().waitFor();
    await ui.page.locator('.acc-card .card-meters .meter.is-ghost').first().waitFor();
    assert.equal(await ui.page.locator('.hero .gauge-pct').count(), 0, 'no percent shown before Claude answers');
  });
});

/** What the browser kept from the previous visit (web/dashboard/last-known-figures.ts). */
function lastVisit() {
  const at = new Date(Date.now() - 20 * 60_000).toISOString();
  const limits = (session, week) => ({
    fetchedAt: at,
    raw: 'Current session …',
    note: '',
    limits: [
      { label: 'Current session', kind: 'session', scope: null, percent: session, resetsText: null, resetsAt: new Date(Date.now() + 3 * 3600_000).toISOString() },
      { label: 'Current week (all models)', kind: 'week', scope: 'all models', percent: week, resetsText: null, resetsAt: new Date(Date.now() + 3 * 86_400_000).toISOString() },
    ],
  });
  const totals = (n) => ({ input: n, output: n, cacheWrite: 0, cacheRead: n * 10, excludingCacheRead: n * 2, apiResponses: 3, sessions: 1 });
  const usage = {
    generatedAt: Date.now() - 20 * 60_000,
    firstActivity: Date.now() - 5 * 86_400_000,
    lastActivity: Date.now() - 20 * 60_000,
    windows: { today: totals(20_000), last7d: totals(80_000), last30d: totals(90_000) },
    daily: Array.from({ length: 14 }, (_, i) => ({ ...totals(i * 3000), date: new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10) })),
    byModel7d: [{ ...totals(50_000), model: 'claude-opus-4' }],
  };
  return { 'lastKnownFigures.v1': { limits: { a: limits(40, 85), b: limits(5, 30) }, usage: { a: usage }, savedAt: Date.now() } };
}

test("figures on their way, later visit: the previous visit's real figures, dimmed, with their time and 'đang cập nhật…'", async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready]);
  await atEveryWidth(
    'figures-stale',
    async (ui) => {
      await holdFigures(ui);
      await ui.page.goto(`${base}/manage/`);
      await ui.page.locator('.hero-limits.is-stale .gauge').first().waitFor();
      await ui.page.locator('.hero .updating', { hasText: 'đang cập nhật' }).waitFor();
      await ui.page.locator('.usage.is-stale .tile').first().waitFor();
      assert.equal(await ui.page.locator('.usage-contributors').count(), 0, 'kept before this field existed: no section, no error');
      await ui.page.locator('.acc-card .card-meters.is-stale').first().waitFor();
    },
    { localStorage: lastVisit() },
  );
});

test('empty: nothing connected, ~/.claude logged out', async () => {
  sandbox.seed([]);
  await atEveryWidth('empty', (ui) => loadDashboard(ui));
});

test('server unreachable: the list says so instead of breaking', async () => {
  sandbox.seed([ACCOUNTS.active]);
  await atEveryWidth(
    'server-error',
    async (ui) => {
      await ui.page.route('**/api/**', (route) => route.abort('connectionrefused'));
      await ui.page.goto(`${base}/manage/`);
      await ui.page.getByText('Không kết nối được server').waitFor();
      ui.errors.length = 0; // the refused requests are the scenario
    },
  );
});

test('dialogs: connect, switch (sessions to close), delete, project memory', async () => {
  sandbox.seed([ACCOUNTS.active, ACCOUNTS.ready, ACCOUNTS.long]);
  const project = path.join(sandbox.root, 'work', 'dialog-project');
  fs.mkdirSync(path.join(project, '.git'), { recursive: true });
  const open = {
    connect: async (ui) => {
      await ui.page.locator('#connect').click();
      await ui.page.locator('#connect-dialog[open]').waitFor();
    },
    switch: async (ui) => {
      await ui.page.locator('.acc-card[data-id="c"] .btn-switch').click();
      await ui.page.locator('#switch-dialog[open] #sw-sessions li').first().waitFor();
    },
    delete: async (ui) => {
      await ui.page.locator('.acc-card[data-id="c"] button[data-act="delete"]').click();
      await ui.page.locator('#sensitive-dialog[open]').waitFor();
      await ui.page.locator('#sa-delete-dir').check();
    },
    memory: async (ui) => {
      await ui.page.locator('#pm-add').click();
      await ui.page.locator('#pm-path').fill(project);
      await ui.page.locator('#pm-check').click();
      await ui.page.locator('#pm-preview:not(:empty)').waitFor();
    },
  };
  for (const [name, openDialog] of Object.entries(open)) {
    await atEveryWidth(
      `dialog-${name}`,
      async (ui) => {
        await loadDashboard(ui);
        await openDialog(ui);
        await ui.page.waitForLoadState('networkidle');
      },
      expanded(['c']),
    );
  }
});
