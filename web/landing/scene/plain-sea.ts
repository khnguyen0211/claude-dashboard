// What stands behind a picture until its sea is drawn, a moment later (plan 20): sky and water in the scene's own colours, and nothing that
// could then be seen twice. scripts/build/build-landing.mjs writes it into the stylesheet, so it is there at the first paint.
import { linear, skyAt } from '../../scene/lighthouse-palette.ts';
import type { Theme } from '../../shared/appearance-modes.ts';
import { HAZE, NIGHT } from './approach.ts';
import { BEFORE, MORNING, OPENING } from './stands.ts';

type Colour = readonly number[];

const screen = (hex: string): Colour => linear(hex).map((v) => Math.pow(v, 1 / 2.2));
const mixed = (a: Colour, b: Colour, share: number): Colour => a.map((v, i) => v + ((b[i] ?? 0) - v) * share);
const css = (colour: Colour): string => `rgb(${colour.map((v) => Math.round(Math.min(1, v) * 255)).join(' ')})`;

/** A colour before the light comes up, as the shader of the approach darkens it (by day: the haze of the morning). */
const early = (colour: Colour, theme: Theme): Colour =>
  theme === 'dark'
    ? colour.map((v, i) => v * v * (NIGHT.deep[i] ?? 0) + v * (NIGHT.plain[i] ?? 0))
    : mixed(colour, HAZE.colour, HAZE.share);

function plainSea(theme: Theme, dim: boolean): string {
  const sky = skyAt(theme, (theme === 'dark' ? OPENING.hour : MORNING.opening) - BEFORE);
  const [top, low, sea] = [screen(sky.top), screen(sky.low), screen(sky.sea)];
  const [a, b, c, d] = [top, low, mixed(low, sea, 0.25), mixed(low, sea, 0.75)].map((colour) => css(dim ? early(colour, theme) : colour));
  return `linear-gradient(${a}, ${b} var(--horizon, 51%), ${c} var(--horizon, 51%), ${d})`;
}

/** Only with a script and WebGL: everyone else has the picture with the lighthouse (landing/styles/base.css). */
export const plainSeaRules = (): string =>
  (['light', 'dark'] as const)
    .map((theme) => {
      const page = `.js:not(.no-webgl)${theme === 'dark' ? '[data-theme="dark"]' : ''}`;
      return `${page} .scene { background: ${plainSea(theme, false)}; }\n${page} .opening .scene { background: ${plainSea(theme, true)}; }`;
    })
    .join('\n');
