// Tet, the lunar New Year (from the 28th of the last month to the 5th of the first): the tree in yellow apricot blossom, red and gold on
// the tower, apricot and peach blossoms on the wind; in the dark theme fireworks far over the sea.
import { tr } from '../../shared/i18n.ts';
import { either, inLunarMonth } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';
import { spring } from './spring.ts';

const BLOSSOMS: Air = {
  sprite: 'blossom',
  each: 44_000,
  most: 46,
  size: [8, 18],
  fall: [18, 42],
  sway: [16, 42],
  wind: -22,
  colours: ['#ffd335', '#ffc21a', '#ffe06a', '#ff9dba', '#f9799f'],
  rest: 'lies',
};

export const tet: Scenery = {
  id: 'tet',
  name: tr('Lunar New Year', 'Tết'),
  sign: 'M9.800 12a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0-4.400 0M12 9.800c-2.600-1.800-2.600-5.400 0-6.800c2.600 1.400 2.600 5 0 6.800M14.100 11.300c.9-3 4.300-4.100 6.500-2.100c-.5 2.900-3.900 4-6.500 2.100M13.300 13.800c3.100-.1 5.200 2.800 4 5.500c-2.900.4-5-2.500-4-5.500M10.700 13.800c1 3-1.100 5.900-4 5.500c-1.200-2.700.9-5.600 4-5.500M9.900 11.300c-2.600 1.900-6 .8-6.500-2.100c2.200-2 5.600-.9 6.500 2.100',
  when: either(inLunarMonth(12, 28, 30), inLunarMonth(1, 1, 5)),
  scene: {
    ...spring.scene,
    leaf: '#ffe04a',
    leaf2: '#eda20c',
    air: { low: '#ffdca0', top: '#8fb6dc', sea: '#2f8790' },
    amount: 0.4,
    lights: ['#ff3b2f', '#ffcf4a', '#ff3b2f', '#ffcf4a'],
  },
  air: { light: BLOSSOMS, dark: { ...BLOSSOMS, company: 'fireworks' } },
};
