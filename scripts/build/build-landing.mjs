// Builds the landing page (plan 17) into landing/dist/, the folder GitHub Pages serves (.github/workflows/landing.yml):
//   index.html (English), vi/index.html (Vietnamese), assets/ (scripts, one stylesheet, fonts, pictures)
//   node scripts/build/build-landing.mjs     then open landing/dist/index.html: every address is relative, no server needed
// The words are in landing/page.html and landing/sections/, both languages side by side as on every page of the app.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { applyAppearance } from '../../src/interfaces/http/appearance-html.ts';
import { plainSeaRules } from '../../web/landing/scene/plain-sea.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FROM = path.join(ROOT, 'landing');
const PUBLIC = path.join(ROOT, 'public');
/** The app's own styles first (colours, keys, limit bars), then the page's, in reading order. */
const STYLES = [
  ...['fonts', 'tokens', 'controls', 'limits'].map((name) => path.join(PUBLIC, 'styles', `${name}.css`)),
  ...['base', 'screens', 'opening', 'night', 'projects', 'seasons', 'closing'].map((name) => path.join(FROM, 'styles', `${name}.css`)),
];

const read = (/** @type {string[]} */ ...parts) => fs.readFileSync(path.join(...parts), 'utf8');

/** @param {'en' | 'vi'} language */
function page(language) {
  const whole = read(FROM, 'page.html').replace(/^ *<!-- section: ([\w-]+) -->$/gm, (_line, name) => read(FROM, 'sections', `${name}.html`).trimEnd());
  const html = applyAppearance(whole, { mode: 'dark', language, scenery: 'auto' });
  return html.replace(/<!--(?!\[)[\s\S]*?-->\n?/g, '');
}

export async function buildLanding(out = path.join(FROM, 'dist')) {
  const assets = path.join(out, 'assets');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'vi'), { recursive: true });
  fs.cpSync(path.join(FROM, 'pictures'), assets, { recursive: true });
  fs.cpSync(path.join(PUBLIC, 'fonts'), path.join(assets, 'fonts'), { recursive: true, filter: (f) => !f.endsWith('.md') });
  fs.copyFileSync(path.join(PUBLIC, 'icons', 'app.svg'), path.join(assets, 'app.svg'));
  const css = [...STYLES.map((file) => read(file)), plainSeaRules()].join('\n').replaceAll('url(/fonts/', 'url(fonts/');
  fs.writeFileSync(path.join(assets, 'landing.css'), (await esbuild.transform(css, { loader: 'css', minify: true })).code);
  await esbuild.build({
    absWorkingDir: ROOT,
    entryPoints: { boot: 'web/landing/boot.ts', landing: 'web/landing/main.ts' },
    outdir: assets,
    bundle: true,
    minify: true,
    format: 'iife', // a plain script: modules do not load from disk
    target: 'es2022',
    legalComments: 'none',
    logLevel: 'warning',
  });
  fs.writeFileSync(path.join(out, 'index.html'), page('en'));
  fs.writeFileSync(path.join(out, 'vi', 'index.html'), page('vi'));
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  console.log(`Landing page: ${path.join(await buildLanding(), 'index.html')}`);
}
