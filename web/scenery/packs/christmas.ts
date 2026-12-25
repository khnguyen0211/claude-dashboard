// Christmas and New Year: winter, with coloured lights wound round the lighthouse.
import { tr } from '../../shared/i18n.ts';
import { betweenDays } from '../dates.ts';
import type { Scenery } from '../scenery.ts';
import { winter } from './winter.ts';
import { christmasMusic } from './scores/christmas.ts';

export const christmas: Scenery = {
  id: 'christmas',
  name: tr('Christmas', 'Giáng sinh'),
  sign: 'M12 3l4.5 5.5H14l4 5h-3l4.500 5.500h-15L9 13.500H6l4-5H7.500zM12 19v2.500',
  when: betweenDays('12-10', '01-06'),
  scene: {
    ...winter.scene,
    air: { low: '#eef4ee', top: '#86b3a6', sea: '#3f7f78', glow: '#e6d3ac' },
    evening: { low: '#2f6a58', top: '#071f1a', sea: '#08332d', glow: '#8fc7a8' },
    lights: ['#ff7059', '#ffd275', '#70f4a9', '#94cbff'],
  },
  page: {
    light: { tint: '#d3e6d6', accent: '#1c6b3f', mark: '#c62f2f', lamp: '#ffcf70' },
    dark: { tint: '#0b2417', accent: '#ffc862', mark: '#ff7a6e', data: '#6fcf97' },
  },
  air: winter.air,
  music: christmasMusic,
};
