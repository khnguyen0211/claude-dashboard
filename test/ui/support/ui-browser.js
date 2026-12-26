// Real browser for UI tests: the Edge (or Chrome) already installed on the machine, driven headless by
// playwright-core (no browser download). Every page records console errors, uncaught exceptions and
// failed HTTP responses; `check()` fails on any of them plus the layout rules (layout-audit.js), and
// saves a screenshot under test-output/ui/ for a human look.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { auditLayout } from './layout-audit.js';

export const WIDTHS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'phone-390', width: 390, height: 844 },
];

/** CAD_UI_STILL=1: pictures for compare-screenshots.mjs, without what differs between two runs of the same code. */
const STILL = process.env.CAD_UI_STILL === '1';

/** Runs in the page: animations at their end, drawn scenery hidden, clock times and the sandbox's random name made equal. */
function holdStill() {
  for (const a of document.getAnimations()) {
    try {
      a.finish();
    } catch {
      a.cancel(); // an endless one
    }
  }
  document.head.append(Object.assign(document.createElement('style'), { textContent: 'canvas, home-time, .plot { visibility: hidden !important; } * { caret-color: transparent !important; }' }));
  const same = (s) => s.replace(/cad-sandbox-\w{6}/g, 'cad-sandbox-000000').replace(/\d{1,2}:\d{2}(:\d{2})?/g, (t) => t.replace(/\d/g, '0')).replace(/\b\d{1,2}\/\d{1,2}\b/g, '00/00').replace(/\d+( ngày|d) 0/g, '0$1 0').replace(/Hôm qua |Yesterday |T\d |CN /g, '');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (same(n.data) !== n.data) n.data = same(n.data);
}

const SHOT_DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'test-output', 'ui');

export async function launchBrowser(args = []) {
  let lastError;
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: true, args });
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`UI tests need Microsoft Edge or Google Chrome installed: ${lastError?.message}`);
}

/**
 * A page that remembers what went wrong while it was used.
 * `allowHttpErrors`: URL substrings whose 4xx/5xx answers are part of the scenario.
 */
export async function openPage(
  browser,
  { width = 1366, height = 768, allowHttpErrors = [], localStorage: stored = {}, colorScheme = 'dark', motion = false } = {},
) {
  // Reduced motion: entrance/fill animations show their final state at once, so every screenshot is the settled page.
  // `motion: true` = the owner's browser (entrance animations run): for behaviour that only breaks while they do.
  const reducedMotion = motion ? 'no-preference' : 'reduce';
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, locale: 'vi-VN', reducedMotion });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    // The browser's own "Failed to load resource" line for an HTTP error the scenario expects is not a page error
    const expected = allowHttpErrors.some((part) => (msg.location().url ?? '').includes(part));
    if (msg.type() === 'error' && !expected) errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`uncaught: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400 && !allowHttpErrors.some((part) => res.url().includes(part))) {
      errors.push(`HTTP ${res.status()} ${new URL(res.url()).pathname}`);
    }
  });
  if (Object.keys(stored).length) {
    await page.addInitScript((entries) => {
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, JSON.stringify(v));
    }, stored);
  }
  return {
    page,
    errors,
    async setWidth({ width: w, height: h }) {
      await page.setViewportSize({ width: w, height: h });
    },
    /** Layout + error check of what is on screen now; throws one message listing everything wrong. */
    async check(label) {
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(auditLayout);
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      if (STILL) await page.evaluate(holdStill);
      await page.screenshot({ path: path.join(SHOT_DIR, `${label}.png`), fullPage: true });
      const all = [...errors.splice(0), ...problems];
      if (all.length) throw new Error(`${label}:\n  - ${all.join('\n  - ')}`);
    },
    close: () => context.close(),
  };
}
