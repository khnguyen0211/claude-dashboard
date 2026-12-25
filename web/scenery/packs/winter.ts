// Winter: snow on the island, the roof, the tree and the hills; it falls, and piles up on the keys and the cards.
import { tr } from '../../shared/i18n.ts';
import { inMonths } from '../dates.ts';
import type { Air, Scenery } from '../scenery.ts';

const SNOW: Air = {
  sprite: 'snow',
  each: 12_500,
  most: 170,
  size: [1.6, 5.2],
  fall: [20, 66],
  sway: [6, 22],
  wind: -7,
  colours: ['#ffffff'],
  rest: 'piles',
};

export const winter: Scenery = {
  id: 'winter',
  name: tr('Winter', 'Mùa đông'),
  sign: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4.3 11l3.3-.9-.9-3.3M19.7 13l-3.3.9.9 3.3M19.7 11l-3.3-.9.9-3.3M4.3 13l3.3.9-.9 3.3',
  when: inMonths(12, 1, 2),
  scene: {
    leaf: '#a9bcbd',
    leaf2: '#587674',
    grass: '#8a9a86',
    line: 0.55,
    flowers: 0,
    snow: 1,
    air: { low: '#eef3f8', top: '#a9c0d4', sea: '#4d8193' },
    amount: 0.42,
  },
  air: { light: SNOW, dark: SNOW },
};
