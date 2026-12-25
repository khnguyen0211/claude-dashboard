// What a season changes in the picture (plan 13): the tree and the grass of the island, snow on what looks up, and a breath of its
// colour in the sky and the sea. Without a season: the island of plan 12, no tree. Pure: test/unit/web/season.test.ts.
import type { Theme } from '../../shared/appearance-modes.ts';
import { isFestive, type Season } from '../../shared/season.ts';
import { linear, mix, type SkyColours } from './lighthouse-palette.ts';

interface Look {
  readonly leaf: string;
  readonly leaf2: string;
  readonly grass: string;
  /** Above this height the rock is grown over. */
  readonly line: number;
  readonly flowers: number;
  readonly snow: number;
  /** Sky at the horizon, top of the sky, sea; how much of each (light theme). */
  readonly air: readonly [low: string, top: string, sea: string];
  readonly amount: number;
}

const LOOKS: Readonly<Record<Season, Look>> = {
  spring: {
    leaf: '#ffcbdb',
    leaf2: '#e87f9f',
    grass: '#7fae4a',
    line: 0.3,
    flowers: 1,
    snow: 0,
    air: ['#ffdfe6', '#8fc3e6', '#2f8f93'],
    amount: 0.3,
  },
  summer: {
    leaf: '#93ca57',
    leaf2: '#3a8a3d',
    grass: '#5e9c3c',
    line: 0.22,
    flowers: 0.35,
    snow: 0,
    air: ['#d6f3f2', '#2f9be0', '#0a93a0'],
    amount: 0.38,
  },
  autumn: {
    leaf: '#ffad38',
    leaf2: '#d5501f',
    grass: '#b08a3c',
    line: 0.34,
    flowers: 0,
    snow: 0,
    air: ['#ffd9a8', '#86a9bd', '#3b7274'],
    amount: 0.36,
  },
  winter: {
    leaf: '#a9bcbd',
    leaf2: '#587674',
    grass: '#8a9a86',
    line: 0.55,
    flowers: 0,
    snow: 1,
    air: ['#eef3f8', '#a9c0d4', '#4d8193'],
    amount: 0.42,
  },
};

/** The sky of the hour with the season in it. The dark theme takes only a hint: it stays dark. */
export function seasonSky(sky: SkyColours, season: Season | null, theme: Theme): SkyColours {
  if (!season) return sky;
  const { air, amount } = LOOKS[season];
  const share = theme === 'dark' ? amount * 0.12 : amount * (1 - 0.7 * sky.night);
  return { ...sky, low: mix(sky.low, air[0], share), top: mix(sky.top, air[1], share * 0.8), sea: mix(sky.sea, air[2], share) };
}

/** The shader's values of the season (lighthouse-shader.ts). */
export function seasonUniforms(season: Season | null, date = new Date()): Readonly<Record<string, number | readonly number[]>> {
  const look = season ? LOOKS[season] : null;
  return {
    uTree: look ? 1 : 0,
    uSnow: look?.snow ?? 0,
    uFlowers: look?.flowers ?? 0,
    uFest: season === 'winter' && isFestive(date) ? 1 : 0,
    uGrassLine: look?.line ?? 0.83,
    uLeaf: linear(look?.leaf ?? '#000000'),
    uLeaf2: linear(look?.leaf2 ?? '#000000'),
    uGrass: linear(look?.grass ?? '#4f7f72'),
  };
}
