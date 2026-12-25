// Valentine's day and the days before it: hearts that come to rest on the keys and the cards.
import { betweenDays } from '../dates.js';

const HEARTS = {
  sprite: 'heart',
  each: 48_000,
  most: 42,
  size: [8, 20],
  fall: [16, 40],
  sway: [16, 44],
  wind: -14,
  colours: ['#f0476f', '#ff7d9c', '#d92c55', '#ffa9bf'],
  rest: 'lies',
};

export const valentine = {
  id: 'valentine',
  name: 'Valentine',
  sign: 'M12 20C5 15 3.500 11.500 3.500 8.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.300C20.500 11.500 19 15 12 20z',
  when: betweenDays('02-10', '02-14'),
  page: {
    light: { tint: '#fbd0db', accent: '#c21f56', mark: '#d92c55', data: '#93408f', lamp: '#ffa9c0' },
    dark: { tint: '#33101f', accent: '#ffa5be', mark: '#ff7d9c', data: '#d79be0' },
  },
  air: { light: HEARTS, dark: HEARTS },
};
