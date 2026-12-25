// Autumn: the tree in orange and red, dry grass, a warmer sky, leaves on the wind.
import { tr } from '../../shared/i18n.ts';
import { inMonths } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { autumnMusic } from './scores/autumn.ts';

const LEAVES: Air = {
  sprite: 'leaf',
  each: 56_000,
  most: 36,
  size: [9, 20],
  fall: [26, 60],
  sway: [24, 60],
  wind: -34,
  colours: ['#e8892b', '#cf4f22', '#d9a53a', '#a8431f', '#f0b24a'],
  rest: 'lies',
};

export const autumn: Scenery = {
  id: 'autumn',
  name: tr('Autumn', 'Mùa thu'),
  sign: 'M5 19c0-8 4-13.5 14-14 .5 9-4.5 14.5-12 13M4 21c2.5-5.5 6-9 10.5-11.5',
  when: inMonths(9, 10, 11),
  scene: {
    leaf: '#ffad38',
    leaf2: '#d5501f',
    grass: '#b08a3c',
    line: 0.34,
    flowers: 0,
    snow: 0,
    air: { low: '#ffd9a8', top: '#c79f8c', sea: '#6d7a63', glow: '#ffbe7a' },
    amount: 0.5,
    evening: { low: '#a5603a', top: '#2c1a18', sea: '#3a2a22', glow: '#ff9a4a' },
  },
  page: {
    light: { tint: '#f6dcbc', accent: '#a34a12', mark: '#c8452f', data: '#5f7a1e', lamp: '#ffb765' },
    dark: { tint: '#2c1a10', accent: '#ffb765', mark: '#ff8f5a', data: '#9cc46a' },
  },
  air: { light: LEAVES, dark: LEAVES },
  music: autumnMusic,
};
