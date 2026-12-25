// What falls in each season and how (plan 13). Pure numbers: the drawing is in sprites.ts, the movement in falling.ts.
import type { Season } from '../../shared/season.ts';

export type Kind = 'snow' | 'petal' | 'leaf' | 'seed' | 'firefly';

export interface WeatherKind {
  readonly kind: Kind;
  /** One for so many square pixels of the page, and never more than `most`. */
  readonly each: number;
  readonly most: number;
  /** Size, px; speed down, px/s; how far it sways, px. Far away .. near. */
  readonly size: readonly [number, number];
  readonly fall: readonly [number, number];
  readonly sway: readonly [number, number];
  /** The steady wind, px/s: petals and leaves come from the island's tree, towards the text. */
  readonly wind: number;
  readonly colours: readonly string[];
}

const SNOW: WeatherKind = {
  kind: 'snow',
  each: 12_500,
  most: 170,
  size: [1.6, 5.2],
  fall: [20, 66],
  sway: [6, 22],
  wind: -7,
  colours: ['#ffffff'],
};
const PETALS: WeatherKind = {
  kind: 'petal',
  each: 42_000,
  most: 48,
  size: [6, 15],
  fall: [20, 46],
  sway: [18, 46],
  wind: -26,
  colours: ['#ffcfdd', '#ffb3c9', '#f58fb0', '#ffe6ee'],
};
const LEAVES: WeatherKind = {
  kind: 'leaf',
  each: 56_000,
  most: 36,
  size: [9, 20],
  fall: [26, 60],
  sway: [24, 60],
  wind: -34,
  colours: ['#e8892b', '#cf4f22', '#d9a53a', '#a8431f', '#f0b24a'],
};
const SEEDS: WeatherKind = {
  kind: 'seed',
  each: 90_000,
  most: 18,
  size: [5, 10],
  fall: [-9, 8],
  sway: [20, 44],
  wind: -16,
  colours: ['#ffffff'],
};
const FIREFLIES: WeatherKind = {
  kind: 'firefly',
  each: 62_000,
  most: 30,
  size: [2, 4],
  fall: [-5, 5],
  sway: [26, 60],
  wind: 0,
  colours: ['#f4ff9a'],
};

export function weatherOf(season: Season, dark: boolean): WeatherKind {
  if (season === 'winter') return SNOW;
  if (season === 'spring') return PETALS;
  if (season === 'autumn') return LEAVES;
  return dark ? FIREFLIES : SEEDS;
}

export const howMany = ({ each, most }: WeatherKind, width: number, height: number): number =>
  Math.min(most, Math.round((width * height) / each));

export const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;
