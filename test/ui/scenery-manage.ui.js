// Plan 13 rows 11-13: the scenery on the managed pages in a real browser: behind the tables, never over a text or a click.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { USAGE, seedDay } from './support/seed.js';
import { choose, inked, snowOn, until } from './support/scenery-probe.js';
import { Sandbox } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
beforeEach(async () => {
  app.auth.authenticated = true;
  await seedDay(app, sandbox);
  await app.post('/api/settings', { scenery: 'auto' });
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
    WIDTHS.map((size) =>
      on('/', async (ui, page) => (await scenario(ui, page), ui.check(`${label}-${size.name}`)), { ...size, ...options }),
    ),
  );
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
}

const LIGHT = { motion: true, colorScheme: 'light' };

const PAGES = { overview: '/manage/', accounts: '/manage/accounts/', projects: '/manage/projects/', usage: '/manage/usage/' };

test('managed pages in the snow, less motion: they hold at every width; the menu item and the sheet wear it', async () => {
  await app.post('/api/settings', { scenery: 'christmas' });
  for (const [name, url] of Object.entries(PAGES))
    await everyWidth(`scenery-manage-${name}`, async (_ui, page) => {
      await open(page, url);
      await until(
        () => inked(page, 1),
        (n) => n > 100,
        'snow lies on the ledges',
      );
      assert.equal(await inked(page, 0), 0, 'nothing in the air without motion');
    });
});

test('less motion: the snow stays on its button when the page moves under the still picture', () =>
  on('/', async (_ui, page) => {
    await app.post('/api/settings', { scenery: 'winter' });
    await open(page, PAGES.accounts);
    const button = '.hd .btn.primary';
    await until(() => snowOn(page, button, 1), (n) => n > 0.5, 'the button wears snow');
    await page.evaluate(() => (document.querySelector('.hd').style.paddingTop = '90px')); // no element comes or goes
    await until(() => snowOn(page, button, 1), (n) => n > 0.5, 'the snow went with it');
  }));

test('managed pages: what falls is behind the page, what lies takes no click; the menu keeps its snow on the page shown; the key saves', () =>
  on(
    '/',
    async (_ui, page) => {
      await open(page, PAGES.accounts);
      await choose(page, 'winter');
      await page.keyboard.press('Escape');
      await until(
        () => inked(page, 0),
        (n) => n > 50,
        'it snows',
      );
      await until(
        () => snowOn(page, '.ad-side [data-page="accounts"]', 1),
        (n) => n > 0.5,
        'the page shown is marked with snow',
      );
      const order = await page.evaluate(() => {
        const z = (sel) => Number(getComputedStyle(document.querySelector(sel)).zIndex);
        return { falls: z('scenery-weather canvas'), page: Math.min(z('.ad-main'), z('.ad-side'), z('.ad-bar')) };
      });
      assert.ok(order.falls < order.page, 'the pieces fall behind texts and tables');
      const item = await page.locator('.ad-side [data-page="usage"]').boundingBox();
      await page.mouse.click(item.x + 40, item.y + 2);
      await page.waitForURL('**/manage/usage/');
      await until(
        () => snowOn(page, '.ad-side [data-page="usage"]', 1),
        (n) => n > 0.5,
        'the snow is on the new page',
      );
      await until(
        () => snowOn(page, '.ad-side [data-page="accounts"]', 1),
        (n) => n < 0.2,
        'and not on the old one',
      );
      assert.equal((await app.get('/api/settings')).body.scenery, 'winter');
    },
    LIGHT,
  ));

test('the whole page wears the colours of its scenery: at the first paint, at a switch without a reload, and none with "none"', () =>
  on('/', async (_ui, page) => {
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const key = () => page.evaluate(() => getComputedStyle(document.querySelector('.hd .btn.primary')).backgroundColor);
    await app.post('/api/settings', { scenery: 'off' });
    await open(page, PAGES.accounts);
    const [plain, plainKey] = [await ground(), await key()];
    assert.equal(plain, 'rgb(207, 228, 227)', 'the sea green of tokens.css');
    await choose(page, 'valentine');
    await until(async () => (await ground()) !== plain && (await key()) !== plainKey, Boolean, 'ground and keys changed');
    await page.waitForTimeout(1600);
    const [r, g, b] = (await ground()).match(/\d+/g).map(Number);
    assert.ok(r > g + 20 && r > b, `the ground is pink: ${r} ${g} ${b}`);
    const settled = await ground();
    await page.keyboard.press('Escape');
    await page.addInitScript(() => requestAnimationFrame(() => (window.firstGround = getComputedStyle(document.documentElement).getPropertyValue('--bg'))));
    await page.reload();
    await page.locator('.hd').waitFor();
    assert.equal(await ground(), settled);
    const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg'));
    assert.equal(await page.evaluate(() => window.firstGround), token, 'already pink at the first frame');
    await choose(page, 'off');
    await until(ground, (now) => now === plain, 'back to the sea green');
  }, LIGHT));

test("a project's page has the same key and the same air", () =>
  on('/', async (ui, page) => {
    await app.post('/api/settings', { scenery: 'spring' });
    const { body } = await app.get('/api/projects');
    const [project] = Array.isArray(body) ? body : Object.values(body).find(Array.isArray);
    await open(page, `/manage/projects/detail/?id=${project.id}`);
    assert.equal(await page.locator('scenery-weather').getAttribute('data-air'), 'petal');
    await page.locator('#scenery-key').waitFor();
    await ui.check('scenery-project');
  }));
