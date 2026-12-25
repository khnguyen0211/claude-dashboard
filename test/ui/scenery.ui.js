// Plan 13 rows 6-8, 14: the seasons and festivals on the home page in a real browser: every pack of the registry at every width (a new one
// is covered by itself), the key, snow that lies and is swept, one scenery turning into another. Managed pages:
// scenery-manage.ui.js.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { USAGE, seedDay } from './support/seed.js';
import { fakeHello } from './support/fake-hello.js';
import { choose, inked, snowOn, until } from './support/scenery-probe.js';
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
