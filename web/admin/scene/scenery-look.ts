// What a scenery's look (web/scenery/scenery.ts) does to the picture (plan 13): the tree and the grass of the island, snow on what looks
// up, lights on the tower, a breath of its colour in the sky and the sea. Two looks can be mixed: that is how one turns into the
// other. Without any: the island of plan 12, no tree. Pure: test/unit/web/scenery.test.ts.
import type { Theme } from '../../shared/appearance-modes.ts';
import type { SceneLook, SkyTint } from '../../scenery/scenery.ts';
import { linear, mix, type SkyColours } from './lighthouse-palette.ts';

/** A look with every value there, so that any two can be mixed. */
export interface FullLook extends Required<SceneLook> {
  readonly tree: number;
  readonly lit: number;
}

const DARK = '#000000';
/** How much of its evening colours the dark theme takes. */
const EVENING = 0.86;
const BARE: FullLook = {
  leaf: DARK,
  leaf2: DARK,
  grass: '#4f7f72',
  line: 0.83,
  flowers: 0,
  snow: 0,
  air: { low: DARK, top: DARK, sea: DARK, glow: DARK },
  evening: { low: DARK, top: DARK, sea: DARK, glow: DARK },
  amount: 0,
  lights: [DARK, DARK, DARK, DARK],
  lit: 0,
  moon: 1,
  tree: 0,
};

export function fullLook(look: SceneLook | null): FullLook {
  if (!look) return BARE;
  const { lights, moon = 1 } = look;
  return {
    ...look,
    lights: lights ?? BARE.lights,
    lit: lights ? 1 : 0,
    moon,
    tree: 1,
  };
}

/** What one side does not have at all is taken from the other: its strength is what grows, never its colour out of black. */
export function mixLooks(a: FullLook, b: FullLook, share: number): FullLook {
  if (share >= 1 || a === b) return b;
  const n = (from: number, to: number) => from + (to - from) * share;
  const c = (from: string, to: string, hasFrom = 1, hasTo = 1) => (!hasFrom ? to : !hasTo ? from : mix(from, to, share));
  const tint = (x: SkyTint, y: SkyTint): SkyTint => {
    const of = (k: keyof SkyTint) => c(x[k], y[k], a.tree, b.tree);
    return { low: of('low'), top: of('top'), sea: of('sea'), glow: of('glow') };
  };
  const bulb = (i: 0 | 1 | 2 | 3) => c(a.lights[i], b.lights[i], a.lit, b.lit);
  return {
    leaf: c(a.leaf, b.leaf, a.tree, b.tree),
    leaf2: c(a.leaf2, b.leaf2, a.tree, b.tree),
    grass: c(a.grass, b.grass),
    line: n(a.line, b.line),
    flowers: n(a.flowers, b.flowers),
    snow: n(a.snow, b.snow),
    air: tint(a.air, b.air),
    evening: tint(a.evening, b.evening),
    amount: n(a.amount, b.amount),
    lights: [bulb(0), bulb(1), bulb(2), bulb(3)],
    lit: n(a.lit, b.lit),
    moon: n(a.moon, b.moon),
    tree: n(a.tree, b.tree),
  };
}

/** The sky of the hour with the scenery in it: the picture has the colours of the page around it, and still tells the time. */
export function scenerySky(sky: SkyColours, look: FullLook, theme: Theme): SkyColours {
  const dark = theme === 'dark';
  const share = dark ? EVENING * look.tree : look.amount * (1 - 0.5 * sky.night);
  if (!share) return sky;
  const tint = dark ? look.evening : look.air;
  return {
    ...sky,
    low: mix(sky.low, tint.low, share),
    top: mix(sky.top, tint.top, share * 0.85),
    sea: mix(sky.sea, tint.sea, share),
    glow: mix(sky.glow, tint.glow, share),
  };
}

/** The shader's values of the look (lighthouse-shader.ts). `night` 0..1: by day the sun keeps its size. */
export function lookUniforms(look: FullLook, night: number): Readonly<Record<string, number | readonly number[]>> {
  const [a, b, c, d] = look.lights;
  return {
    uTree: look.tree,
    uSnow: look.snow,
    uFlowers: look.flowers,
    uFest: look.lit,
    uBulb1: linear(a),
    uBulb2: linear(b),
    uBulb3: linear(c),
    uBulb4: linear(d),
    uDisc: 1 + (look.moon - 1) * night,
    uGrassLine: look.line,
    uLeaf: linear(look.leaf),
    uLeaf2: linear(look.leaf2),
    uGrass: linear(look.grass),
  };
}
