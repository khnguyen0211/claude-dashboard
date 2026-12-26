// The landing page as it is published, for the tests that open it: built once into a temporary folder, opened from there in a real browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildLanding } from '../../../scripts/build/build-landing.mjs';
import { launchBrowser, openPage } from './ui-browser.js';

/** A picture with its lighthouse in it. */
export const WHOLE = '.scene[data-picture="whole"]';

/** `args`: switches of the browser, such as one that takes the graphics card away. */
export async function openSite({ args } = {}) {
  const site = await buildLanding(fs.mkdtempSync(path.join(os.tmpdir(), 'cad-landing-ui-')));
  const browser = await launchBrowser(args);
  const address = (language) => pathToFileURL(path.join(site, language === 'vi' ? 'vi/index.html' : 'index.html')).href;

  /** `until`: what must be there before the scenario starts. `before`: code that runs in the page ahead of its own. */
  async function on(language, scenario, { mode, until = WHOLE, before, ...options } = {}) {
    const ui = await openPage(browser, options);
    try {
      if (mode) await ui.page.addInitScript((m) => localStorage.getItem('landing.mode') ?? localStorage.setItem('landing.mode', m), mode);
      if (before) await ui.page.addInitScript(before);
      await ui.page.goto(address(language));
      await ui.page.locator(until).first().waitFor();
      await scenario(ui.page, ui);
      assert.deepEqual(ui.errors, []);
    } finally {
      await ui.close();
    }
  }
  const close = async () => {
    await browser.close();
    fs.rmSync(site, { recursive: true, force: true });
  };
  return { browser, address, on, close };
}
