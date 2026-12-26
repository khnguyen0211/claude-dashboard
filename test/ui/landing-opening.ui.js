// Plan 20: how the landing page opens. While the graphics card prepares the lighthouse the page shows the sea itself, never a second
// lighthouse of another size behind it (what the visitor saw at every reload before), and a card that cannot draw it gets the picture.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { WHOLE, openSite } from './support/landing-site.js';

let site;
before(async () => (site = await openSite()));
after(() => site?.close());

const SEA = '#opening-scene[data-picture="sea"]';
const ISLAND = '#opening-scene[data-picture="whole"]';
/** Shapes where the old picture fitted least, and the owner's own window. */
const WINDOWS = [[1382, 637], [1920, 940], [3440, 1290], [820, 1180], [390, 844]];

/** In the page: the shader with the island is not ready until `letGo()`; `refuse()` = the driver does not take it; `window.noSea`: nor the small ones. */
function holdTheIsland() {
  const gl = WebGLRenderingContext.prototype;
  const { shaderSource, attachShader, getExtension, getProgramParameter } = gl;
  const [island, held, sea, small] = [new WeakSet(), new WeakSet(), new WeakSet(), new WeakSet()];
  let state = 'held';
  window.letGo = () => (state = 'free');
  window.refuse = () => (state = 'refused');
  gl.shaderSource = function (shader, source) {
    if (source.includes('shadeObj(q,')) island.add(shader);
    if (source.includes('uCome')) sea.add(shader);
    return shaderSource.call(this, shader, source);
  };
  gl.attachShader = function (program, shader) {
    if (island.has(shader)) held.add(program);
    if (sea.has(shader)) small.add(program);
    return attachShader.call(this, program, shader);
  };
  gl.getExtension = function (name) {
    return name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91b1 } : getExtension.call(this, name);
  };
  gl.getProgramParameter = function (program, what) {
    if (what === 0x91b1) return !held.has(program) || state !== 'held';
    if (what === this.LINK_STATUS && (held.has(program) ? state === 'refused' : window.noSea && small.has(program))) return false;
    return getProgramParameter.call(this, program, what);
  };
}

/** In the page: `lose()` = the graphics card is gone. */
function loseTheCard() {
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const context = getContext.call(this, kind, ...rest);
    if (kind === 'webgl') window.lose = () => context.getExtension('WEBGL_lose_context').loseContext();
    return context;
  };
}

/** How much of the picture has the red of the tower. */
const redOf = (page) =>
  page.evaluate(() => {
    const from = document.querySelector('#opening-scene canvas');
    const small = Object.assign(document.createElement('canvas'), { width: 400, height: 200 });
    const pen = small.getContext('2d');
    pen.drawImage(from, 0, 0, 400, 200);
    const { data } = pen.getImageData(0, 0, 400, 200);
    let red = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 90 && data[i] > data[i + 1] * 2 && data[i] > data[i + 2] * 2) red++;
    return red;
  });
const grounds = (page) => page.evaluate(() => [...document.querySelectorAll('.scene')].map((el) => getComputedStyle(el).backgroundImage));

test('while the lighthouse is not ready there is the sea and no lighthouse, at every size; then there is one', async () => {
  for (const [width, height] of WINDOWS)
    await site.on(
      'en',
      async (page) => {
        const where = `${width}x${height}`;
        for (const ground of await grounds(page)) assert.doesNotMatch(ground, /url\(/, `${where}: a picture stands behind the scene`);
        assert.equal(await redOf(page), 0, `${where}: a tower in the sea that waits`);
        await page.screenshot({ path: `test-output/ui/landing-opening-waits-${where}.png` });
        await page.evaluate(() => window.letGo());
        await page.locator(ISLAND).waitFor();
        assert.ok((await redOf(page)) > 20, `${where}: the tower is there`);
        await page.screenshot({ path: `test-output/ui/landing-opening-whole-${where}.png` });
      },
      { width, height, mode: 'light', until: SEA, before: holdTheIsland },
    );
});

test('the word of the lamp has its colour at once; its glow comes with the lamp', () =>
  site.on(
    'en',
    async (page) => {
      const word = () => page.evaluate(() => (({ color, textShadow }) => ({ color, textShadow }))(getComputedStyle(document.querySelector('.opening .lit'))));
      const heading = await page.evaluate(() => getComputedStyle(document.querySelector('.opening h1')).color);
      const waiting = await word();
      assert.notEqual(waiting.color, heading, 'the colour of the lamp');
      assert.equal(waiting.textShadow, 'none');
      await page.evaluate(() => window.letGo());
      await page.locator('.opening.is-lit').waitFor();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.opening .lit')).textShadow !== 'none');
      assert.equal((await word()).color, waiting.color);
    },
    { motion: true, until: SEA, before: holdTheIsland },
  ));

test('a card that refuses the lighthouse, or is lost while it prepares it, gets the picture with the lighthouse', async () => {
  for (const [what, end] of [
    ['refused', () => window.refuse()],
    ['lost', () => window.lose()],
  ])
    await site.on(
      'en',
      async (page) => {
        await page.evaluate(end);
        await page.locator('html.no-webgl').waitFor({ state: 'attached' });
        for (const ground of await grounds(page)) assert.match(ground, /url\(/, `${what}: the picture`);
        assert.equal(await page.locator('#opening-scene.is-drawn').count(), 0, `${what}: nothing drawn hides it`);
        assert.ok(await page.locator('.opening').getByRole('link', { name: 'Install it' }).isVisible());
      },
      { until: SEA, before: `(${loseTheCard})();(${holdTheIsland})()` },
    );
});

test('the long way the first time, a short one after a reload or in the other language; a tab of its own starts anew', () =>
  site.on('en', async (page) => {
    const way = () => page.locator('.opening').getAttribute('data-way');
    assert.equal(await way(), 'first');
    await page.reload();
    await page.locator(WHOLE).first().waitFor();
    assert.equal(await way(), 'again');
    await page.locator('[data-lang-key="vi"]').click();
    await page.waitForURL(/vi\/index\.html/);
    await page.locator(WHOLE).first().waitFor();
    assert.equal(await way(), 'again');
    const other = await page.context().newPage();
    await other.goto(site.address('en'));
    await other.locator(WHOLE).first().waitFor();
    assert.equal(await other.locator('.opening').getAttribute('data-way'), 'first');
  }));

/** In the page: what the opening has shown, one after the other. */
function keepWhatWasShown() {
  window.shown = [];
  new MutationObserver(() => {
    const picture = document.querySelector('#opening-scene')?.dataset.picture;
    if (picture && window.shown.at(-1) !== picture) window.shown.push(picture);
  }).observe(document, { subtree: true, childList: true, attributeFilter: ['data-picture'] });
}

test('the way to the island is there at every visit, also when a reload has everything ready at once', () =>
  site.on(
    'en',
    async (page) => {
      for (const visit of ['first visit', 'reload', 'one more']) {
        if (visit !== 'first visit') await page.reload();
        await page.locator(ISLAND).waitFor();
        const shown = await page.evaluate(() => window.shown);
        assert.deepEqual(shown.slice(-2), ['coming', 'whole'], `${visit}: ${shown.join(', ')}`);
      }
    },
    { motion: true, until: ISLAND, before: keepWhatWasShown },
  ));

/** How red the picture is with the tower at its place: the same page for who wants less motion, where nothing is ever on its way. */
const atItsPlace = async () => {
  let red = 0;
  await site.on('en', async (page) => void (red = await redOf(page)), { mode: 'light', until: ISLAND });
  return red;
};

test('who comes back to the opening after the lighthouse was ready finds it at its place, not far away in full light', () =>
  site.on(
    'en',
    async (page) => {
      await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await page.waitForFunction(() => document.querySelector('#opening-scene').getBoundingClientRect().bottom < 0);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.evaluate(() => window.letGo());
      await page.locator('#close-scene[data-picture="whole"]').waitFor();
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.locator(ISLAND).waitFor();
      const back = await redOf(page);
      const end = await atItsPlace();
      assert.ok(back > end * 0.7, `the tower has ${back} of its ${end}`);
    },
    { mode: 'light', motion: true, until: SEA, before: holdTheIsland },
  ));

test('a tab opened behind another one keeps the way to the island until it is looked at', () =>
  site.on(
    'en',
    async (page) => {
      await page.waitForTimeout(600); // everything is ready long before
      assert.deepEqual(await page.evaluate(() => window.shown), [], 'nothing is drawn for nobody');
      await page.evaluate(() => {
        window.away = false;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.locator('#opening-scene[data-picture="coming"]').waitFor();
    },
    {
      motion: true,
      until: '.opening',
      before: `window.away = true; Object.defineProperty(document, 'hidden', { get: () => window.away }); (${keepWhatWasShown})();`,
    },
  ));

test('the card is lost later: the pictures of the page, and the night still tells its hours', () =>
  site.on(
    'en',
    async (page) => {
      await page.evaluate(() => window.lose());
      await page.locator('html.no-webgl').waitFor({ state: 'attached' });
      assert.equal(await page.locator('.scene.is-drawn').count(), 0, 'no drawing of the old light or hour stays');
      await page.evaluate(() => document.querySelectorAll('.chapter')[3].scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction(() => document.querySelector('.sky-clock').textContent === '23:30');
    },
    { motion: true, until: ISLAND, before: loseTheCard },
  ));

test('the sea is refused: the lighthouse comes all the same', () =>
  site.on(
    'en',
    async (page) => {
      await page.evaluate(() => window.letGo());
      await page.locator(ISLAND).waitFor();
      assert.equal(await page.locator('html.no-webgl').count(), 0);
    },
    { until: '.opening', before: `window.noSea = true; (${holdTheIsland})();` },
  ));

test('a picture reached before the lighthouse is ready shows the sea, then the lighthouse', () =>
  site.on(
    'en',
    async (page) => {
      await page.evaluate(() => document.querySelector('#night').scrollIntoView({ behavior: 'instant' }));
      await page.locator('#night-scene[data-picture="sea"]').waitFor();
      await page.evaluate(() => window.letGo());
      await page.locator('#night-scene[data-picture="whole"]').waitFor();
    },
    { motion: true, until: SEA, before: holdTheIsland },
  ));

test('drawn by the processor: nothing sails in, the lighthouse is at its place at once', async () => {
  const slow = await openSite({ args: ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    await slow.on(
      'en',
      async (page) => {
        const renderer = await page.evaluate(() => {
          const gl = document.createElement('canvas').getContext('webgl');
          return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
        });
        assert.match(renderer, /swiftshader/i);
        await page.evaluate(() => window.letGo());
        await page.locator(ISLAND).waitFor();
        const first = await redOf(page);
        const end = await atItsPlace();
        assert.ok(first > end * 0.7, `the tower has ${first} of its ${end}`);
      },
      { mode: 'light', motion: true, until: SEA, before: holdTheIsland },
    );
  } finally {
    await slow.close();
  }
});

test('blocked storage: the page opens the long way, and works', () =>
  site.on('en', async (page) => assert.equal(await page.locator('.opening').getAttribute('data-way'), 'first'), {
    before: () => Object.defineProperty(window, 'sessionStorage', { get: () => { throw new DOMException('blocked', 'SecurityError'); } }),
  }));

test('less motion: the whole lighthouse with its lamp lit, nothing on its way', () =>
  site.on('en', async (page) => {
    await page.locator('.opening.is-lit').waitFor();
    const picture = () => page.evaluate(() => document.querySelector('#opening-scene canvas').toDataURL('image/jpeg', 0.3));
    const first = await picture();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await picture(), first);
  }));

test('a picture further down is drawn before the reader comes to it', () =>
  site.on(
    'en',
    async (page) => {
      await page.evaluate(() => {
        const top = document.querySelector('#night-scene').getBoundingClientRect().top;
        scrollTo({ top: top - innerHeight - 60, behavior: 'instant' });
      });
      assert.ok(await page.evaluate(() => document.querySelector('#night-scene').getBoundingClientRect().top > innerHeight), 'not on screen yet');
      await page.locator('#night-scene[data-picture="whole"]').waitFor({ state: 'attached' });
    },
    { width: 1382, height: 637 },
  ));
