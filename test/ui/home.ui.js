// Plan 12 rows 7-8: the home page in a real browser on the real server. Locked: nothing about an account is asked for or
// shown; unlocking lights it in place; its cards act like the pages behind them. Every width, light and dark, both languages.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS, S, USAGE, seedDay } from './support/seed.js';
import { fakeHello } from './support/fake-hello.js';
import { Sandbox, readJson } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100)]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
beforeEach(async () => {
  app.auth.authenticated = true;
  await seedDay(app, sandbox);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

async function on(url, scenario, options = {}) {
  const ui = await openPage(browser, options);
  try {
    await scenario(ui, ui.page);
  } finally {
    await ui.close();
  }
}
const open = async (page, url = '/') => {
  await page.goto(`${base}${url}`);
  await page.waitForLoadState('networkidle');
};

async function everyWidth(label, scenario, options) {
  const results = await Promise.allSettled(
    WIDTHS.map((size) => on('/', async (ui, page) => (await scenario(ui, page), ui.check(`${label}-${size.name}`)), { ...size, ...options })),
  );
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
}

for (const colorScheme of ['light', 'dark']) {
  test(`locked, ${colorScheme}, every width: only the auth status is asked for, nothing about an account is on the page`, async () => {
    app.auth.authenticated = false;
    await everyWidth(
      `home-locked-${colorScheme}`,
      async (_ui, page) => {
        const asked = [];
        page.on('request', (r) => r.url().includes('/api/') && asked.push(new URL(r.url()).pathname));
        await open(page);
        await page.locator('#unlock').waitFor();
        assert.deepEqual([...new Set(asked)], ['/api/auth/status']);
        assert.equal(await page.locator('.berth').count(), 0);
        assert.doesNotMatch(await page.locator('body').innerText(), /@|uuid|%/);
        assert.equal(await page.locator('#lock').isVisible(), false);
        await page.keyboard.press('Control+k');
        assert.equal(await page.locator('#quick-launcher[open]').count(), 0, 'Ctrl K opens nothing while locked');
      },
      { colorScheme },
    );
  });
}

test('locked: a language and light / dark can be chosen; they are saved once unlocked', async () => {
  app.auth.authenticated = false;
  await on('/', async (ui, page) => {
    await fakeHello(page, app);
    await open(page);
    await page.locator('#theme-key').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await Promise.all([page.waitForEvent('load'), page.locator('[data-lang-key="en"]').click()]);
    await page.locator('#unlock', { hasText: 'Unlock with Windows Hello' }).waitFor();
    assert.equal(new URL(page.url()).search, '?mode=dark&language=en');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.locator('#unlock').click();
    await page.locator('#unlock.is-asking', { hasText: 'Waiting for Windows Hello' }).waitFor();
    await page.evaluate(() => window.answerHello());
    await page.locator('.in-use[data-account="a"]').waitFor();
    assert.equal(new URL(page.url()).search, '');
    const saved = (await app.get('/api/settings')).body;
    assert.deepEqual([saved.language, saved.mode], ['en', 'dark']);
    await ui.check('home-saved-look');
  }, { colorScheme: 'light' });
});

test('unlocking: stays on the page, the lamp is lit, the cards come; locking puts everything away', async () => {
  app.auth.authenticated = false;
  await on('/', async (ui, page) => {
    await fakeHello(page, app);
    await open(page);
    assert.equal(await page.locator('lighthouse-scene[lit]').count(), 0);
    await page.locator('#unlock').click();
    await page.locator('#unlock.is-asking').waitFor();
    await ui.check('home-asking');
    await page.evaluate(() => window.answerHello());
    await page.locator('lighthouse-scene[lit][account="a"]').waitFor();
    await page.locator('.recent li[data-session]').first().waitFor();
    assert.equal(new URL(page.url()).pathname, '/');
    await page.route('**/api/auth/logout', (r) => ((app.auth.authenticated = false), r.fulfill({ json: { ok: true } })));
    await page.locator('#lock').click();
    await page.locator('#unlock').waitFor();
    assert.equal(await page.locator('.berth').count(), 0);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('admin.lastPage.v1')), null);
  });
});

test('Windows Hello refused: the reason and "try again" in the dialog; a locked page key goes straight to its page', async () => {
  app.auth.authenticated = false;
  await on('/', async (ui, page) => {
    await fakeHello(page, app, { answer: 'refuse' });
    await open(page);
    await page.locator('#open-projects').click();
    await page.locator('#unlock.is-asking').waitFor();
    await page.evaluate(() => window.answerHello());
    await page.locator('#gate[open] .gate-status.error', { hasText: 'Đã hủy hoặc hết thời gian' }).waitFor();
    await ui.check('home-hello-refused');
  });
  await on('/', async (_ui, page) => {
    await fakeHello(page, app);
    await open(page);
    await page.locator('#open-projects').click();
    await page.locator('#unlock.is-asking').waitFor();
    await page.evaluate(() => window.answerHello());
    await page.waitForURL('**/manage/projects/');
  });
});

test('B2: the server cannot be reached: said so, never "set up the first passkey"; the same key works once it is back', async () => {
  app.auth.authenticated = false;
  await on('/', async (ui, page) => {
    await fakeHello(page, app);
    await open(page);
    const refuse = (r) => r.abort('connectionrefused');
    await page.route('**/api/auth/status', refuse);
    await page.locator('#unlock').click();
    await page.locator('#gate[open] .gate-status.error', { hasText: 'Không kết nối được server' }).waitFor();
    assert.equal(await page.locator('#setup-code').isVisible(), false);
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 });
      ui.errors.length = 0; // the refused request is the scenario
      await ui.check(`home-unreachable-${width}`);
    }
    await page.unroute('**/api/auth/status', refuse);
    await page.locator('#gate-go').click();
    await page.locator('#unlock.is-asking').waitFor();
    assert.equal(await page.locator('#gate[open]').count(), 0);
    await page.evaluate(() => window.answerHello());
    await page.locator('lighthouse-scene[lit]').waitFor();
    ui.errors.length = 0;
  });
});

test('first time on this machine: the setup code is asked for', async () => {
  app.auth.authenticated = false;
  await on('/', async (ui, page) => {
    await fakeHello(page, app, { setup: true });
    await open(page);
    await page.locator('#unlock').click();
    await page.locator('#gate[open] #setup-code:focus').waitFor();
    await ui.check('home-setup');
  });
});

for (const colorScheme of ['light', 'dark']) {
  test(`unlocked, ${colorScheme}, every width`, () =>
    everyWidth(`home-open-${colorScheme}`, async (_ui, page) => {
      await open(page);
      await page.locator('.recent li[data-session]').first().waitFor();
      await page.locator('.others li[data-account="d"] .stt').waitFor();
    }, { colorScheme }));
}

test('home page: "Open Claude" asks for the folder and the account too, every width (decision 92)', () =>
  everyWidth('home-open-folder', async (_ui, page) => {
    await open(page);
    await page.locator('.in-use [data-act="run"]').click();
    await page.locator('#launch-dialog[open] .fs-row').first().waitFor();
    assert.equal(await page.locator('#la-open').isDisabled(), true, 'nothing opens before a folder is chosen');
  }));

test('the cards act: open Claude, switch the machine, open a conversation, reconnect', () =>
  on('/', async (ui, page) => {
    await open(page);
    await page.locator('.in-use [data-act="run"]').click();
    await page.locator('#launch-dialog[open] .fs-row', { hasText: 'sample-app' }).click(); // never a folder by itself (decision 92)
    await page.locator('#la-open:enabled').click();
    await page.locator('#toast.show', { hasText: 'Đã mở Claude tại sample-app' }).waitFor();
    assert.equal(app.opened.at(-1).target.id, 'a');
    await page.locator('.others li[data-account="b"] .btn-switch').click();
    await page.locator('#switch-dialog[open] #sw-sessions li').first().waitFor();
    await ui.check('home-switch');
    await page.locator('#sw-confirm').click();
    await page.locator('.in-use[data-account="b"]').waitFor();
    await page.locator('lighthouse-scene[account="b"]').waitFor();
    assert.equal(readJson(sandbox.live.stateFile).oauthAccount.accountUuid, 'uuid-b');
    assert.match(await page.locator('.others li[data-account="d"] a.btn').getAttribute('href'), /accounts\/\?id=d$/);
    await page.locator(`.recent li[data-session="${S(1)}"] a`).click();
    await page.locator('#conversation-pane .vtitle').waitFor();
  }));

test('nobody logged in, no project: said on the cards', async () => {
  sandbox.seed([]);
  await everyWidth('home-empty', async (_ui, page) => {
    await open(page);
    await page.locator('.in-use h2', { hasText: 'Chọn account' }).waitFor();
    await page.locator('.recent .empty', { hasText: 'Chưa có conversation nào' }).waitFor();
  });
  sandbox.seed([ACCOUNTS.ready]);
  await on('/', async (_ui, page) => {
    await open(page);
    await page.locator('.others li[data-account="b"] .btn-switch').waitFor();
  });
});

test('without WebGL the page works on a plain sky', () =>
  on('/', async (ui, page) => {
    await page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null));
    await open(page);
    await page.locator('.recent li[data-session]').first().waitFor();
    assert.equal(await page.locator('lighthouse-scene.is-ready').count(), 0);
    await ui.check('home-no-webgl');
  }));

test('while the scene gets ready: this hour\'s colours the first time, the picture drawn last time after that', () =>
  on('/', async (_ui, page) => {
    const background = () => page.locator('lighthouse-scene').evaluate((el) => el.style.background);
    await open(page);
    assert.match(await background(), /^linear-gradient/);
    await page.locator('lighthouse-scene.is-ready').waitFor();
    await page.reload();
    await page.locator('home-time .clock').waitFor();
    assert.match(await background(), /data:image\/jpeg/);
  }));

test('clock: every digit is drawn whole, in the middle of its place (the right edge of 0 and 8 was cut off, 25/12/2026)', () =>
  on('/', async (_ui, page) => {
    await open(page);
    const bad = await page.evaluate(async () => {
      await document.fonts.ready;
      const pen = document.createElement('canvas').getContext('2d');
      const wrong = [];
      for (const digit of [document.querySelector('.clock-group .digit'), document.querySelector('.seconds .digit')]) {
        const num = digit.querySelector('.num');
        const css = getComputedStyle(num);
        const em = parseFloat(css.fontSize);
        pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        const [slot, box] = [digit.getBoundingClientRect(), num.getBoundingClientRect()];
        const clips = getComputedStyle(digit).overflowX !== 'visible';
        for (const d of '0123456789') {
          const m = pen.measureText(d);
          const start = box.left + (box.width - (m.width + parseFloat(css.letterSpacing))) / 2;
          const [left, right] = [start - m.actualBoundingBoxLeft, start + m.actualBoundingBoxRight];
          if (clips && (left < slot.left || right > slot.right)) wrong.push(`${d} is cut off`);
          if (Math.abs(start + m.width / 2 - (slot.left + slot.right) / 2) > em * 0.02) wrong.push(`${d} is off its middle`);
        }
      }
      return wrong;
    });
    assert.deepEqual(bad, []);
  }));
