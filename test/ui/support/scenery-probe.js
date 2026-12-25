// Looks at the canvases of <scenery-weather> in UI tests: what is painted, where snow lies, and the scenery key.
import assert from 'node:assert/strict';

/** Painted pixels of a layer: 0 = what falls (on the home page: everything), 1 = what lies on the managed pages. */
export const inked = (page, layer = 0) =>
  page.evaluate((n) => {
    const c = document.querySelectorAll('scenery-weather canvas')[n];
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    return data.filter((v, i) => i % 4 === 3 && v).length;
  }, layer);
/** How much of the strip just above an element is covered with snow, 0..1. */
export const snowOn = (page, selector, layer = 0) =>
  page.evaluate(
    ([sel, n]) => {
      const [c, box] = [document.querySelectorAll('scenery-weather canvas')[n], document.querySelector(sel).getBoundingClientRect()];
      const s = c.width / innerWidth;
      const { data } = c.getContext('2d').getImageData((box.left + 30) * s, (box.top - 3) * s, (box.width - 60) * s, 3 * s);
      return data.filter((v, i) => i % 4 === 3 && v > 120).length / (data.length / 4);
    },
    [selector, layer],
  );
export const until = async (what, ok, message, seconds = 4) => {
  for (let i = 0; i < seconds * 10; i++) {
    if (ok(await what())) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(message);
};

export async function choose(page, id) {
  if (!(await page.locator('#scenery-pop:popover-open').count())) await page.locator('#scenery-key').click();
  await page.locator(`[data-scenery-choice="${id}"]`).click();
}
