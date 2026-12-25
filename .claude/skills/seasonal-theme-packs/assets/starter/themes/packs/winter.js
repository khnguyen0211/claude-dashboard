// Winter: snow falls, and piles up on the keys and the cards.
import { inMonths } from '../dates.js';

const SNOW = {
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

export const winter = {
  id: 'winter',
  name: 'Winter',
  sign: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4.3 11l3.3-.9-.9-3.3M19.7 13l-3.3.9.9 3.3M19.7 11l-3.3-.9.9-3.3M4.3 13l3.3.9-.9 3.3',
  when: inMonths(12, 1, 2),
  page: {
    light: { tint: '#cfe0f2', accent: '#235c9c', mark: '#c8452f' },
    dark: { tint: '#0c1c34', accent: '#a9d4ff', mark: '#ff8a7a', data: '#6fb4f0' },
  },
  air: { light: SNOW, dark: SNOW },
};
