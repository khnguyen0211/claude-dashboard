// Plan 13 rows 6-8, 11-12: the seasons and festivals in a real browser. Home page: every pack at every width, the key, snow that lies and
// is swept, one scenery turning into another. Managed pages: the same behind the tables, never over a text. The tests take the packs
// from the registry's own popup, so a new pack is covered by itself.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { USAGE, seedDay } from './support/seed.js';
import { fakeHello } from './support/fake-hello.js';
import { Sandbox } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const { FESTIVALS, SEASONS } = await import('../../web/scenery/registry.ts');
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

/** Painted pixels of a layer: 0 = what falls (on the home page: everything), 1 = what lies on the managed pages. */
const inked = (page, layer = 0) =>
  page.evaluate((n) => {
    const c = document.querySelectorAll('scenery-weather canvas')[n];
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    return data.filter((v, i) => i % 4 === 3 && v).length;
  }, layer);
/** How much of the strip just above an element is covered with snow, 0..1. */
const snowOn = (page, selector, layer = 0) =>
  page.evaluate(
    ([sel, n]) => {
      const [c, box] = [document.querySelectorAll('scenery-weather canvas')[n], document.querySelector(sel).getBoundingClientRect()];
      const s = c.width / innerWidth;
      const { data } = c.getContext('2d').getImageData((box.left + 30) * s, (box.top - 3) * s, (box.width - 60) * s, 3 * s);
      return data.filter((v, i) => i % 4 === 3 && v > 120).length / (data.length / 4);
    },
    [selector, layer],
  );
const until = async (what, ok, message) => {
  for (let i = 0; i < 40; i++) {
    if (ok(await what())) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(message);
};
async function choose(page, id) {
  if (!(await page.locator('#scenery-pop:popover-open').count())) await page.locator('#scenery-key').click();
  await page.locator(`[data-scenery-choice="${id}"]`).click();
}

for (const { id, air } of [...SEASONS, ...FESTIVALS])
  test(`${id}, less motion: the home page holds at every width, locked and unlocked`, async () => {
    for (const locked of [true, false]) {
      app.auth.authenticated = !locked;
      await everyWidth(`scenery-${id}-${locked ? 'locked' : 'open'}`, async (_ui, page) => {
        await open(page, `/?scenery=${id}`);
        await page
          .locator(locked ? '#unlock' : '.berth')
          .first()
          .waitFor();
        if (air.dark.rest === 'piles')
          await until(
            () => inked(page),
            (n) => n > 500,
            'snow lies on the keys and cards even without motion',
          );
      });
    }
  });

test('the scenery key: at once, in the address while locked, saved once unlocked; "none" ends the weather; the snow never takes a click', async () => {
  app.auth.authenticated = false;
  await on(
    '/',
    async (ui, page) => {
      await fakeHello(page, app);
      await open(page);
      await choose(page, 'autumn');
      assert.equal(new URL(page.url()).search, '?scenery=autumn');
      assert.equal(await page.locator('scenery-weather').getAttribute('data-air'), 'leaf');
      await ui.check('scenery-popup');
      await choose(page, 'winter');
      await page.keyboard.press('Escape');
      const key = await page.locator('#unlock').boundingBox();
      await page.mouse.click(key.x + key.width / 2, key.y + 3); // through the snow
      await page.locator('#unlock.is-asking').waitFor();
      await page.evaluate(() => window.answerHello());
      await page.locator('.in-use[data-account="a"]').waitFor();
      assert.equal((await app.get('/api/settings')).body.scenery, 'winter');
      await choose(page, 'off');
      assert.equal(await page.locator('scenery-weather').getAttribute('data-air'), 'none');
      await until(
        () => inked(page),
        (n) => n === 0,
        'the air is empty in the end',
      );
      assert.equal((await app.get('/api/settings')).body.scenery, 'off');
    },
    LIGHT,
  );
});

test('snow lies on a key and the pointer sweeps it off', () =>
  on(
    '/',
    async (_ui, page) => {
      app.auth.authenticated = false;
      await open(page, '/?scenery=winter');
      await until(
        () => snowOn(page, '#unlock'),
        (n) => n > 0.6,
        'the key wears snow',
      );
      const key = await page.locator('#unlock').boundingBox();
      for (let pass = 0; pass < 3; pass++) await page.mouse.move(key.x + (pass % 2 ? 0 : key.width), key.y - 3, { steps: 24 });
      await until(
        () => snowOn(page, '#unlock'),
        (n) => n < 0.4,
        'swept',
      );
    },
    LIGHT,
  ));

test('from one scenery to another: the new air comes in, nothing of the old one stays', () =>
  on(
    '/',
    async (_ui, page) => {
      app.auth.authenticated = false;
      await open(page, '/?scenery=winter');
      await until(
        () => snowOn(page, '#unlock'),
        (n) => n > 0.6,
        'the key wears snow',
      );
      await choose(page, 'summer');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('scenery-weather').getAttribute('data-air'), 'seed');
      await until(
        () => snowOn(page, '#unlock'),
        (n) => n < 0.2,
        'the snow is gone',
      );
    },
    LIGHT,
  ));

// ---- The managed pages ----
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
