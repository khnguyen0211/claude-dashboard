// Builds round landing-reveal-v1 from the real landing page: node mockups/landing-reveal-v1/shared/kit/source/build.mjs
// The page's code is read, patched in memory and bundled into shared/kit/; nothing of the project is changed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { buildLanding } from '../../../../../scripts/build-landing.mjs';
import { skyAt } from '../../../../../web/scene/lighthouse-palette.ts';

const HERE = import.meta.dirname;
const KIT = path.resolve(HERE, '..');
const ROUND = path.resolve(KIT, '..', '..');
const ROOT = path.resolve(ROUND, '..', '..');
const shaders = JSON.stringify(path.join(HERE, 'reveal-shaders.ts'));

const patch = (source, changes) =>
  changes.reduce((s, [a, b]) => {
    if (s.split(a).length !== 2) throw new Error(`not there exactly once: ${a}`);
    return s.replace(a, () => b);
  }, source.replaceAll('\r\n', '\n'));

const PATCHES = {
  'watch-frame.ts': [
    ['  seen = false;\n', '  seen = false;\n  shown = 1;\n  born = 0;\n'],
    // v6: the way is travelled at the pace the eye sees (1 / distance), so the tower grows from the first moment
    ['    this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);', "    const way = document.documentElement.dataset['reveal'] === '6' ? this.#tracks.find((t) => t.key === 'z') : undefined;\n    if (way) values.z = 1 / (1 / way.from + (1 / way.to - 1 / way.from) * glide(Math.min(1, Math.max(0, (now - way.start) / way.ms))));\n    this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);"],
    ['if (this.seen) this.touch();\n    }).observe(host);', "if (this.seen) this.touch();\n    }, { rootMargin: '40% 0px' }).observe(host);"],
  ],
  'watch-stage.ts': [
    ['import { WatchFrame }', `import { SEA_SHADER, revealShader } from ${shaders};\nimport { placeInFrame } from './watch-uniforms.ts';\nimport { linear, skyAt } from '../../scene/lighthouse-palette.ts';\nimport { WatchFrame }`],
    ['const FRAME_MS = 30;', "const FRAME_MS = 30;\nconst MODE = Number(document.documentElement.dataset['reveal'] ?? 1);\nconst SHORT = new URLSearchParams(location.search).get('wait') === '0';\nconst REVEAL_MS = [0, 2600, 3000, 2300, 2800, 1100, SHORT ? 2500 : 4400][MODE] ?? 2600;\nconst WAIT_MS = Number(new URLSearchParams(location.search).get('wait') ?? 0);\nconst [SEA_UNIT, WHOLE_UNIT] = [6, 7];"],
    ['  readonly water: Layer;\n}', '  readonly water: Layer;\n  readonly sea: Program;\n  readonly reveal: Program;\n  readonly seaOnly: Layer;\n  readonly whole: Layer;\n}'],
    ['  #ready = false;\n', '  #ready = false;\n  #early = false;\n'],
    ['const parts = { gl, scene:', 'const [sea, reveal] = [new Program(gl, SEA_SHADER), new Program(gl, revealShader(MODE))];\n    const parts = { gl, sea, reveal, seaOnly: new Layer(gl, SEA_UNIT), whole: new Layer(gl, WHOLE_UNIT), scene:'],
    ['    parts.scene.whenReady(() =>\n', "    sea.whenReady(() => reveal.whenReady(() => {\n      reveal.reads('uSeaOnly', SEA_UNIT);\n      reveal.reads('uWhole', WHOLE_UNIT);\n      this.#early = true;\n      document.documentElement.dataset['seaAt'] = String(Math.round(performance.now()));\n      this.touch();\n    }));\n    parts.scene.whenReady(() =>\n"],
    ['      parts.lay.whenReady(() => {\n', '      parts.lay.whenReady(() => setTimeout(() => {\n'],
    ['        this.touch();\n      }),\n', '        this.touch();\n      }, WAIT_MS)),\n'],
    ['        this.#ready = true;\n', "        this.#ready = true;\n        document.documentElement.dataset['revealAt'] = String(Math.round(performance.now()));\n        if (!this.calm) for (const f of this.#frames) if (f.seen) Object.assign(f, { shown: 0, born: performance.now() });\n"],
    ['if (this.#running || !this.#ready || document.hidden) return;', 'if (this.#running || !(this.#ready || this.#early) || document.hidden) return;'],
    ['      if (shown && frame.moving)', `      if (!this.#ready) {
        if (shown && now - frame.last > FRAME_MS - 8) this.#appear(frame, now);
        again ||= shown && !this.calm;
        continue;
      }
      if (frame.shown < 1) {
        const t = Math.min(1, (now - frame.born) / REVEAL_MS);
        frame.shown = t * t * (3 - 2 * t);
        frame.dirty = true;
        again = true;
        if (shown) this.#appear(frame, now);
        moving ||= shown;
        continue;
      }
      if (shown && frame.moving)`],
    ['  /** The picture at rest, without its water: kept, one', `  #appear(frame: WatchFrame, now: number): void {
    const parts = this.#parts;
    if (!parts || !this.#early) return;
    if (!this.calm) frame.lived += Math.min(0.1, (now - (frame.last || now)) / 1000);
    frame.last = now;
    const size = fit(frame.box, screenScale(), this.#pixels.moving);
    const uniforms = { ...this.#uniforms(frame), uRes: size, uPart: WHOLE };
    parts.seaOnly.into(size, () => parts.sea.draw(uniforms));
    if (this.#ready) parts.whole.into(size, () => parts.scene.draw(uniforms));
    const at = this.#moment(frame);
    const [left] = placeInFrame(at, [-3.9, 0, 0.7]), [right] = placeInFrame(at, [4.4, 0, 0.4]);
    const [mid, roof] = placeInFrame(at, [0, 6.115, 0]), [, shore] = placeInFrame(at, [0, 0, 2.1]);
    const sky = skyAt(pageTheme(), ((frame.stand.hour % 24) + 24) % 24);
    const [low, glow] = [linear(sky.low), linear(sky.glow)];
    const mist = low.map((v, i) => Math.pow(Math.min(1, v * 1.05 + (glow[i] ?? 0) * 0.34 + 0.012), 1 / 2.2));
    this.#show(frame, size, () => parts.reveal.draw({ uRes: size, uMist: mist, uLampAt: placeInFrame(at, [0, 5.18, 0]), uBright: pageTheme() === 'dark' ? 0 : 1, uShown: this.#ready ? frame.shown : 0, uHasWhole: this.#ready ? 1 : 0, uTime: frame.lived + 20, uShore: shore, uRoof: roof, uMid: mid, uHalf: (right - left) * 0.62 }));
  }

  /** The picture at rest, without its water: kept, one`],
  ],
  // When the lamp is lit and its word glows, how long the camera travels, and from how far
  'main.ts': [
    ['const LIGHT_MS = 3600;', "const LIGHT_MS = 3600;\nconst [LIT, LAMP, COME, FAR] = [[0, 0, 0, 0], [1500, 1700, 5100, 1.7], [700, 0, 5600, 1.7], [1700, 1900, 5000, 1.7], [1700, 1900, 5200, 1.7], [3700, 3900, 6200, 23], new URLSearchParams(location.search).get('wait') === '0' ? [850, 350, 2800, 9] : [1600, 1000, 4500, 23]][Number(document.documentElement.dataset['reveal'] ?? 1)] as [number, number, number, number];"],
    ["  need('.opening').classList.add('is-lit');\n", "  setTimeout(() => need('.opening').classList.add('is-lit'), stage.calm ? 0 : LIT);\n"],
    ['LIGHT_MS, 500)', 'LIGHT_MS, LAMP)'],
    ['COME_MS, 200)', 'COME, 200)'],
    ['const COME_MS = 4200;\n', ''],
    ['z: OPENING.z + 1.7,', "z: OPENING.z + (matchMedia('(max-width: 900px)').matches ? Math.min(FAR, 4.5) : FAR),"],
  ],
};

const site = await buildLanding(fs.mkdtempSync(path.join(os.tmpdir(), 'reveal-')));
for (const name of ['landing.css', 'boot.js', 'app.svg', 'sea-dark.jpg', 'sea-light.jpg']) fs.copyFileSync(path.join(site, 'assets', name), path.join(KIT, name));
fs.cpSync(path.join(site, 'assets', 'fonts'), path.join(KIT, 'fonts'), { recursive: true });
await esbuild.build({
  absWorkingDir: ROOT, entryPoints: { landing: 'web/landing/main.ts' }, outdir: KIT, allowOverwrite: true, bundle: true, minify: true, format: 'iife', target: 'es2022', logLevel: 'warning',
  plugins: [{ name: 'reveals', setup: (b) => void b.onLoad({ filter: /web[\\/]landing[\\/](scene[\\/])?(watch-frame|watch-stage|main)\.ts$/ }, (a) => ({ contents: patch(fs.readFileSync(a.path, 'utf8'), PATCHES[path.basename(a.path)]), loader: 'ts', resolveDir: path.dirname(a.path) })) }],
});
const ground = (theme, hour, over = '') => {
  const { top, low, sea } = skyAt(theme, hour);
  const c = (v) => (over ? `color-mix(in srgb,${v} 30%,${over})` : v);
  return `linear-gradient(${c(top)},${c(low)} 51%,${c(`color-mix(in srgb,${sea} 25%,${low})`)} 51%,${c(`color-mix(in srgb,${sea} 75%,${low})`)})`;
};
const on = (theme, extra = '') => `.js:not(.no-webgl)${theme}${extra}`;
const dark = '[data-theme="dark"]';
const rule = (t, x, bg) => `${on(t, x)} .scene,${on(t, x)} .opening .scene{background:${bg}}`;
fs.appendFileSync(path.join(KIT, 'landing.css'), `\n${rule('', '', ground('light', 7.1))}\n${rule(dark, '', ground('dark', 19.5))}\n${[4, 6].map((n) => `${rule('', `[data-reveal="${n}"]`, ground('light', 7.1, '#f2f2ee'))}\n${rule(dark, `[data-reveal="${n}"]`, ground('dark', 19.5, '#0b0a16'))}`).join('\n')}\n/* v6: the word of the lamp has its colour from the start, its glow comes with the lamp */\n.js:not(.no-webgl)[data-reveal="6"] .opening:not(.is-lit) .lit{color:var(--lit)}\n.scene>canvas:first-child{transition-duration:.45s}\n`);
const early = `<script>try{var t=new URLSearchParams(location.search).get('theme');if(t)localStorage.setItem('landing.mode',t)}catch(e){}</script>`;
for (const [file, name] of [['index.html', 'index.html'], ['vi/index.html', 'vi.html']])
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const page = fs.readFileSync(path.join(site, file), 'utf8')
      .replace(/^\s*<(link rel="(canonical|alternate)"|meta (property|name)="(og|twitter):).*\n/gm, '')
      .replace('<html ', `<html data-reveal="${n}" `).replaceAll(/"(\.\.?\/)assets\//g, '"../shared/kit/')
      .replaceAll('href="vi/index.html"', 'href="vi.html"').replaceAll('href="../index.html"', 'href="index.html"').replace('<head>', `<head>\n  ${early}`);
    fs.mkdirSync(path.join(ROUND, `v${n}`), { recursive: true });
    fs.writeFileSync(path.join(ROUND, `v${n}`, name), page);
  }
fs.rmSync(site, { recursive: true, force: true });
console.log('built', ROUND);
