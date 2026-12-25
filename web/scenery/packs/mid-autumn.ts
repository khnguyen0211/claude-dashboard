// The Mid-Autumn festival (the 15th of the 8th lunar month and the days before it): a great golden moon, warm lights on the tower,
// paper and star lanterns rising over the sea.
import { tr } from '../../shared/i18n.ts';
import { inLunarMonth } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { autumn } from './autumn.ts';
import { midAutumnMusic } from './scores/mid-autumn.ts';

const LANTERNS: Air = {
  sprite: 'lantern',
  each: 95_000,
  most: 18,
  size: [12, 28],
  fall: [-9, -22],
  sway: [8, 20],
  wind: -5,
  colours: ['#e8442e', '#f29a2e', '#f6c64a', '#d93a5c'],
  rest: 'never',
};

export const midAutumn: Scenery = {
  id: 'mid-autumn',
  name: tr('Mid-Autumn', 'Trung thu'),
  sign: 'M12 3v2.500M8.500 5.500h7M7 8.500h10c1.700 2.300 1.700 5.700 0 8H7c-1.700-2.300-1.700-5.700 0-8zM12 8.500v8M8.500 19h7M12 19v2.500',
  when: inLunarMonth(8, 10, 16),
  scene: {
    ...autumn.scene,
    air: { low: '#ffcf8f', top: '#8a86b4', sea: '#5a6468', glow: '#ffc65c' },
    amount: 0.5,
    evening: { low: '#6a5a9a', top: '#14163c', sea: '#1a2050', glow: '#ffc65c' },
    lights: ['#ff5a3c', '#ffc24a', '#ff8a2e', '#ffe08a'],
    moon: 2.3,
  },
  page: {
    light: { tint: '#f9ddaa', accent: '#a84d10', mark: '#d9432e', data: '#4a55a2', lamp: '#ffc24a' },
    dark: { tint: '#171a44', accent: '#ffcb5e', mark: '#ff8a5c', data: '#9aa8f5' },
  },
  air: { light: LANTERNS, dark: LANTERNS },
  music: midAutumnMusic,
};
