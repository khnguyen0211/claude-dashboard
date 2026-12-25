// Spring: the tree in blossom, flowers in the grass, petals from the tree on the wind.
import { tr } from '../../shared/i18n.ts';
import { inMonths } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { springMusic } from './scores/spring.ts';

const PETALS: Air = {
  sprite: 'petal',
  each: 42_000,
  most: 48,
  size: [6, 15],
  fall: [20, 46],
  sway: [18, 46],
  wind: -26,
  colours: ['#ffcfdd', '#ffb3c9', '#f58fb0', '#ffe6ee'],
  rest: 'lies',
};

export const spring: Scenery = {
  id: 'spring',
  name: tr('Spring', 'Mùa xuân'),
  sign: 'M12 12c-3-2-3.6-5.6-1.4-8l1.4 1.3 1.4-1.3c2.2 2.4 1.600 6-1.4 8zM12 12c.9-3.5 4.1-5.2 7.1-3.9l-.8 1.7 1.7.9c-1.6 2.8-5.2 3.3-8 1.3zM12 12c3.6-.2 6.2 2.3 5.9 5.6l-1.9-.2-.3 1.9c-3.1-.7-4.7-4-3.7-7.3zM12 12c1.3 3.4-.3 6.6-3.5 7.4l-.4-1.9-1.9.3c-.3-3.2 2.3-5.7 5.8-5.800zM12 12c-2.8 2.2-6.4 1.8-8.1-.9l1.6-1-.8-1.700C7.700 7 11 8.600 12 12z',
  when: inMonths(3, 4, 5),
  scene: {
    leaf: '#ffcbdb',
    leaf2: '#e87f9f',
    grass: '#7fae4a',
    line: 0.3,
    flowers: 1,
    snow: 0,
    air: { low: '#fbe6ea', top: '#a8d4e0', sea: '#4fa39a', glow: '#fff0d8' },
    amount: 0.6,
    evening: { low: '#3f6b5c', top: '#0a2620', sea: '#0b3a33', glow: '#a9d3a4' },
  },
  page: {
    light: { tint: '#d5e8cf', accent: '#1f7a4d', mark: '#d8487a', lamp: '#ffb9cf' },
    dark: { tint: '#0c2a1c', accent: '#ffb3cb', mark: '#ff8fb4', data: '#7fd6a0' },
  },
  air: { light: PETALS, dark: PETALS },
  music: springMusic,
};
