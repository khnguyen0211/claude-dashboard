// Summer: green island, bluer sky; by day dandelion seeds and gulls, in the dark theme fireflies.
import { tr } from '../../shared/i18n.ts';
import { inMonths } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { summerMusic } from './scores/summer.ts';

const SEEDS: Air = {
  sprite: 'seed',
  each: 90_000,
  most: 18,
  size: [5, 10],
  fall: [-9, 8],
  sway: [20, 44],
  wind: -16,
  colours: ['#ffffff'],
  rest: 'never',
  company: 'gulls',
};
const FIREFLIES: Air = {
  sprite: 'firefly',
  each: 62_000,
  most: 30,
  size: [2, 4],
  fall: [-5, 5],
  sway: [26, 60],
  wind: 0,
  colours: ['#f4ff9a'],
  rest: 'never',
};

export const summer: Scenery = {
  id: 'summer',
  name: tr('Summer', 'Mùa hè'),
  sign: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  when: inMonths(6, 7, 8),
  scene: {
    leaf: '#93ca57',
    leaf2: '#3a8a3d',
    grass: '#5e9c3c',
    line: 0.22,
    flowers: 0.35,
    snow: 0,
    air: { low: '#dff4f2', top: '#3a9fdc', sea: '#0a93a8', glow: '#f2dca4' },
    amount: 0.65,
    evening: { low: '#22608a', top: '#06203f', sea: '#053a5a', glow: '#e8b866' },
  },
  page: {
    light: { tint: '#c8e2ef', accent: '#0b6fa8', mark: '#e2703a' },
    dark: { tint: '#06203a', accent: '#ffcf5e', mark: '#ff9a62', data: '#4fc3e8' },
  },
  air: { light: SEEDS, dark: FIREFLIES },
  music: summerMusic,
};
