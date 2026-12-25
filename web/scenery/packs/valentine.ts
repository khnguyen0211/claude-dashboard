// Valentine's day and the days before it: a rosy sunset, the tree in pink, hearts that come to rest on the keys, two gulls side by side.
import { tr } from '../../shared/i18n.ts';
import { betweenDays } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { spring } from './spring.ts';
import { valentineMusic } from './scores/valentine.ts';

const HEARTS: Air = {
  sprite: 'heart',
  each: 48_000,
  most: 42,
  size: [8, 20],
  fall: [16, 40],
  sway: [16, 44],
  wind: -14,
  colours: ['#f0476f', '#ff7d9c', '#d92c55', '#ffa9bf'],
  rest: 'lies',
  company: 'gull-pair',
};

export const valentine: Scenery = {
  id: 'valentine',
  name: tr('Valentine', 'Valentine'),
  sign: 'M12 20C5 15 3.500 11.500 3.500 8.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.300C20.500 11.500 19 15 12 20z',
  when: betweenDays('02-10', '02-14'),
  scene: {
    ...spring.scene,
    leaf: '#ff9db8',
    leaf2: '#d8406c',
    air: { low: '#ffbccb', top: '#b693cf', sea: '#6b6f9c', glow: '#ff8fa3' },
    amount: 0.55,
    evening: { low: '#9a3f66', top: '#2a0c20', sea: '#3a1430', glow: '#ff8fb0' },
    lights: ['#ff5b7f', '#ffc2d1', '#ff5b7f', '#ffe3ea'],
    moon: 1.6,
  },
  page: {
    light: { tint: '#fbd0db', accent: '#c21f56', mark: '#d92c55', data: '#93408f', lamp: '#ffa9c0' },
    dark: { tint: '#33101f', accent: '#ffa5be', mark: '#ff7d9c', data: '#d79be0' },
  },
  air: { light: HEARTS, dark: HEARTS },
  music: valentineMusic,
};
