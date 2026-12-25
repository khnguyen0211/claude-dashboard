// Plan 13 rows 16-18: the page wears the colours of its scenery, and stays as readable as the design it was checked with. Over the
// registry: a new pack is checked without a line here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { contrast, distance, luminance, toLch, withLuminance } from '../../../web/scenery/colours/colour-space.ts';
import { BASE, pageColours, plainColours, type Tokens } from '../../../web/scenery/colours/page-colours.ts';
import { FESTIVALS, SEASONS } from '../../../web/scenery/registry.ts';

const ALL = [...SEASONS, ...FESTIVALS];
const SIDES = ['light', 'dark'] as const;
const at = (t: Tokens, name: string): string => t[name] ?? assert.fail(`no --${name}`);
/** Text on ground, as the pages use them. */
const PAIRS = [
  ...['ink', 'mut', 'acc-t'].flatMap((text) => ['bg', 'p1', 'p2'].map((ground) => [text, ground] as const)),
  ['on-acc', 'acc'],
  ['warn', 'p1'],
  ['bad', 'p1'],
  ['run', 'p1'],
] as const;

test('the colours it starts from are those of tokens.css', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../../public/styles/tokens.css'), 'utf8');
  const [light = '', dark = ''] = css.split(':root[data-theme="dark"]');
  const long = (hex: string) => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex);
  const read = (block: string) => new Map([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]+)/g)].map((m) => [m[1], long(m[2] ?? '')]));
  const [ofLight, ofDark] = [read(light), read(dark)];
  for (const [name, value] of Object.entries(BASE.light)) assert.equal(value, ofLight.get(name), `light --${name}`);
  for (const [name, value] of Object.entries(BASE.dark)) assert.equal(value, ofDark.get(name) ?? ofLight.get(name), `dark --${name}`);
});

test('another hue, the same luminance: also where the screen cannot show it that strong', () => {
  for (const hue of [0, 1, 2, 3, 4, 5, 6]) assert.ok(Math.abs(luminance(withLuminance(0.3, hue, 0.1)) - 0.1) < 0.004, String(hue));
});

test('in every scenery, light and dark, every text keeps its contrast', () => {
  for (const pack of ALL)
    for (const side of SIDES) {
      const worn = { ...BASE[side], ...pageColours(pack)[side] };
      for (const [text, ground] of PAIRS) {
        const [now, before] = [contrast(at(worn, text), at(worn, ground)), contrast(at(BASE[side], text), at(BASE[side], ground))];
        assert.ok(
          now >= Math.min(4.5, before) - 0.05,
          `${pack.id} ${side}: ${text} on ${ground} ${now.toFixed(2)} (was ${before.toFixed(2)})`,
        );
      }
      const key = contrast('#2b1a00', at(worn, 'lamp'));
      assert.ok(key > 7, `${pack.id} ${side}: the unlock key ${key.toFixed(1)}`);
    }
});

test('a calm bar never looks like a warning or an error; those keep their own colours', () => {
  for (const pack of ALL)
    for (const side of SIDES) {
      const worn = pageColours(pack)[side];
      for (const alarm of ['warn', 'bad']) {
        assert.equal(worn[alarm], undefined, 'a scenery does not touch it');
        const apart = distance(at(worn, 'data'), at(BASE[side], alarm));
        assert.ok(apart > 0.1, `${pack.id} ${side}: bars and ${alarm} are ${apart.toFixed(3)} apart`);
      }
    }
});

test('the ground has the hue the pack asked for', () => {
  for (const pack of ALL)
    for (const side of SIDES) {
      const [asked, got] = [toLch(pack.page[side].tint).h, toLch(at(pageColours(pack)[side], 'bg')).h];
      assert.ok(Math.cos(asked - got) > 0.97, `${pack.id} ${side}`);
    }
});

test('without a scenery: the sea green of the design, the same names', () => {
  assert.equal(plainColours().light['bg'], BASE.light['bg']);
  for (const pack of ALL) for (const name of Object.keys(pageColours(pack).light)) assert.ok(name in plainColours().light, name);
});
