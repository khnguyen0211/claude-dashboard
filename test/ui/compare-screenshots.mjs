// Pixel comparison of two screenshot folders (plan 02 Phase 5: a migrated screen must look the same).
//   node test/ui/compare-screenshots.mjs <baseline dir> [<current dir>=test-output/ui]
// Before a frontend migration: `CAD_UI_STILL=1 npm run test:ui` (no clock, no scenery, no half-way fades: only the code can
// differ), copy test-output/ui to a baseline folder. After it: the same again, then this script. Prints the share of differing pixels per screenshot and
// writes a diff image (changed pixels in red over a faded copy) next to the current one for every
// difference. Pixels count as equal within a small tolerance (anti-aliasing noise).
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser } from './support/ui-browser.js';

const TOLERANCE = 24; // per channel, out of 255

const [baselineDir, currentDir = 'test-output/ui'] = process.argv.slice(2);
if (!baselineDir) {
  console.error('usage: node test/ui/compare-screenshots.mjs <baseline dir> [<current dir>]');
  process.exit(2);
}
const diffDir = path.join(currentDir, '..', `${path.basename(currentDir)}-diff`);
fs.rmSync(diffDir, { recursive: true, force: true });
fs.mkdirSync(diffDir, { recursive: true });

const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;

/** Runs in the page: decodes both PNGs, counts differing pixels, returns a diff PNG when they differ. */
async function compareInPage([a, b, tolerance]) {
  const load = (src) => new Promise((resolve, reject) => Object.assign(new Image(), { onload: (e) => resolve(e.target), onerror: reject, src }));
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  if (ia.width !== ib.width || ia.height !== ib.height) return { sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height] };
  const pixels = (img) => {
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, img.width, img.height);
  };
  const pa = pixels(ia);
  const pb = pixels(ib);
  const out = new ImageData(ia.width, ia.height);
  let changed = 0;
  for (let i = 0; i < pa.data.length; i += 4) {
    const diff = [0, 1, 2].some((k) => Math.abs(pa.data[i + k] - pb.data[i + k]) > tolerance);
    if (diff) changed++;
    out.data.set(diff ? [255, 0, 0, 255] : [pb.data[i] / 3, pb.data[i + 1] / 3, pb.data[i + 2] / 3, 255], i);
  }
  if (!changed) return { changed, total: pa.data.length / 4 };
  const c = Object.assign(document.createElement('canvas'), { width: ia.width, height: ia.height });
  c.getContext('2d').putImageData(out, 0, 0);
  return { changed, total: pa.data.length / 4, diff: c.toDataURL('image/png') };
}

const browser = await launchBrowser();
const page = await browser.newPage();
let different = 0;
try {
  for (const name of fs.readdirSync(baselineDir).filter((f) => f.endsWith('.png')).sort()) {
    const current = path.join(currentDir, name);
    if (!fs.existsSync(current)) {
      console.log(`MISSING  ${name}`);
      different++;
      continue;
    }
    const r = await page.evaluate(compareInPage, [dataUrl(path.join(baselineDir, name)), dataUrl(current), TOLERANCE]);
    if (r.sizeA) {
      console.log(`SIZE     ${name}: ${r.sizeA.join('x')} -> ${r.sizeB.join('x')}`);
      different++;
    } else if (r.changed) {
      fs.writeFileSync(path.join(diffDir, name), Buffer.from(r.diff.split(',')[1], 'base64'));
      console.log(`DIFF     ${name}: ${((r.changed / r.total) * 100).toFixed(3)}% (${r.changed} px)`);
      different++;
    } else {
      console.log(`same     ${name}`);
    }
  }
} finally {
  await browser.close();
}
console.log(different ? `\n${different} screenshot(s) differ; diff images in ${diffDir}` : '\nall screenshots identical');
process.exitCode = different ? 1 : 0;
