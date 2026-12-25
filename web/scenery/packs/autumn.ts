// Autumn: the tree in orange and red, dry grass, a warmer sky, leaves on the wind.
import { tr } from '../../shared/i18n.ts';
import { inMonths } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';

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
    air: { low: '#ffd9a8', top: '#86a9bd', sea: '#3b7274' },
    amount: 0.36,
  },
  air: { light: LEAVES, dark: LEAVES },
};
