/* global requestAnimationFrame */
// How busy the page keeps the processor while nobody touches it, per scenery (plan 18, 4.5): the Projects page on the real server
// over a sandbox, motion on. Share of the main thread spent in tasks, and in scripts. Without a graphics card (headless) the
// numbers are higher than on the owner's screen: compare them with each other, not with a budget.
//   node test/perf/scenery.perf.js [seconds]
import { Sandbox } from '../support/sandbox.js';
import { seedDay } from '../ui/support/seed.js';
import { launchBrowser, openPage } from '../ui/support/ui-browser.js';

const SECONDS = Number(process.argv[2]) || 6;
const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
const app = await startTestServer();
const browser = await launchBrowser();
try {
  await seedDay(app, sandbox);
  for (const scenery of ['off', 'winter', 'autumn', 'halloween']) {
    await app.post('/api/settings', { scenery });
    const ui = await openPage(browser, { width: 1600, height: 900, motion: true, colorScheme: 'light' });
    await ui.page.goto(`http://localhost:${app.port}/manage/projects/`);
    await ui.page.waitForLoadState('networkidle');
    await ui.page.waitForTimeout(2500); // the entrance is over
    const cdp = await ui.page.context().newCDPSession(ui.page);
    await cdp.send('Performance.enable');
    const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const [before, frames] = [await read(), ui.page.evaluate((ms) => new Promise((done) => { let n = 0; const end = performance.now() + ms; const tick = () => (n++, performance.now() < end ? requestAnimationFrame(tick) : done(n)); tick(); }), SECONDS * 1000)];
    const fps = (await frames) / SECONDS;
    const after = await read();
    const share = (name) => `${(((after[name] - before[name]) / (after.Timestamp - before.Timestamp)) * 100).toFixed(1)}%`;
    console.log(`${scenery.padEnd(10)} busy ${share('TaskDuration')}  script ${share('ScriptDuration')}  layout ${share('LayoutDuration')}  style ${share('RecalcStyleDuration')}  ${fps.toFixed(0)} fps`);
    await ui.close();
  }
} finally {
  await browser.close();
  await app.close();
  sandbox.dispose();
}
