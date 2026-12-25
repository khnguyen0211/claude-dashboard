// Halloween and the week before it: an orange and purple evening, a great moon, bats over the sea, a lit pumpkin on the key.
import { tr } from '../../shared/i18n.ts';
import { betweenDays } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { autumn } from './autumn.ts';
import { halloweenMusic } from './scores/halloween.ts';

const BATS: Air = {
  sprite: 'bat',
  each: 72_000,
  most: 24,
  size: [12, 34],
  fall: [-7, 6],
  sway: [30, 70],
  wind: -36,
  colours: ['#2a1c3a', '#3a2450', '#1d1428'],
  rest: 'never',
  company: 'pumpkin',
};

export const halloween: Scenery = {
  id: 'halloween',
  name: tr('Halloween', 'Halloween'),
  sign: 'M12 7.500c-5.500-2-8.500 1.500-8.500 6s3 7 8.500 6.500c5.500.5 8.500-2 8.500-6.500s-3-8-8.500-6zM12 7.500c0-2 .8-3.200 2.500-3.800M7.500 13l1.600-2.600 1.600 2.600zM13.300 13l1.600-2.600 1.600 2.600zM8 16c2.500 1.600 5.500 1.600 8 0',
  when: betweenDays('10-25', '10-31'),
  scene: {
    ...autumn.scene,
    leaf: '#e8661c',
    leaf2: '#5a2338',
    grass: '#6f6a35',
    air: { low: '#ffab5e', top: '#7a5fa8', sea: '#3d4a6b', glow: '#ffa23f' },
    amount: 0.6,
    evening: { low: '#6d3a86', top: '#1a0e30', sea: '#241640', glow: '#ffa23f' },
    lights: ['#ff8a1f', '#a463ff', '#ff8a1f', '#7fe05a'],
    moon: 2.4,
  },
  page: {
    light: { tint: '#fbd5ae', accent: '#6a35a8', mark: '#d95f0e', lamp: '#ffa04a' },
    dark: { tint: '#22123a', accent: '#ff9f45', mark: '#ff8a3c', data: '#b48cf0' },
  },
  // Dark bats are lost on a dark sky: there they catch the light of the moon
  air: { light: BATS, dark: { ...BATS, colours: ['#0b0614', '#120a20', '#8d76b8'] } },
  music: halloweenMusic,
};
