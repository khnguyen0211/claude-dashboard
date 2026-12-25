// Checks every pack without a browser: node check-packs.mjs [path/to/themes]
// Text keeps the contrast of the plain design, a calm figure never looks like a warning, every day of the year has an answer.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const themes = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../assets/starter/themes'));
const load = (file) => import(pathToFileURL(path.join(themes, file)).href);
const { FESTIVALS, SEASONS } = await load('registry.js');
const { BASE, pageColours, plainColours } = await load('colours/page-colours.js');
const { contrast, distance } = await load('colours/colour-space.js');

/** [text, ground]: the pairs the design relies on. */
const READ = [['ink', 'bg'], ['ink', 'p1'], ['ink', 'p2'], ['mut', 'bg'], ['mut', 'p1'], ['acc-t', 'p1'], ['on-acc', 'acc'], ['warn', 'p1'], ['bad', 'p1']];
const APART = 0.06;

let bad = 0;
const packs = [...SEASONS, ...FESTIVALS];
if (new Set(packs.map((p) => p.id)).size !== packs.length) console.log(`✖ two packs share an id (${++bad})`);
for (const pack of packs) {
  const found = [];
  if (!/^[a-z][a-z-]*$/.test(pack.id)) found.push('id: lower case and "-" only');
  for (const side of ['light', 'dark']) {
    const plain = plainColours()[side];
    const now = { ...plain, ...pageColours(pack)[side] };
    for (const [text, ground] of READ) {
      const [is, was] = [contrast(now[text], now[ground]), contrast(plain[text], plain[ground])];
      if (is < Math.min(4.5, was) - 0.05) found.push(`${side}: ${text} on ${ground} ${is.toFixed(2)}, was ${was.toFixed(2)}`);
    }
    for (const alarm of ['warn', 'bad']) {
      if (now[alarm] !== BASE[side][alarm]) found.push(`${side}: ${alarm} must not change`);
      const from = distance(now.data, now[alarm]);
      if (from < APART) found.push(`${side}: bars look like "${alarm}" (${from.toFixed(3)}): give the pack a \`data\` colour`);
    }
  }
  bad += found.length;
  console.log(found.length ? `✖ ${pack.id}\n  - ${found.join('\n  - ')}` : `✔ ${pack.id}`);
}
// The plain colours are written twice: in the stylesheet, and here for the arithmetic
const css = fs.readFileSync(path.join(themes, '..', 'tokens.css'), 'utf8');
const blocks = { light: css.match(/:root \{([^}]*)\}/)?.[1] ?? '', dark: css.match(/data-theme=.dark.\] \{([^}]*)\}/)?.[1] ?? '' };
for (const [side, tokens] of Object.entries(BASE))
  for (const [name, value] of Object.entries(tokens))
    if (!blocks[side].includes(`--${name}: ${value};`)) console.log(`✖ tokens.css, ${side}: --${name} is not ${value} (${++bad})`);
const year = Array.from({ length: 366 }, (_, i) => new Date(2028, 0, 1 + i));
const empty = year.filter((d) => !packs.some((p) => p.when(d)));
console.log(empty.length ? `· ${empty.length} days of the year have no pack: "auto" shows the plain design then` : '✔ every day has a pack');
process.exitCode = bad ? 1 : 0;
