// Time of day -> greeting, icon and background palette (body[data-period]): ONE source for every page,
// so the home page and the account page always share the same sky at the same hour.
// Night starts at 22h and ends at 5h. Pure, unit-tested in Node.

import { tr } from './i18n.ts';

export type Period = 'night' | 'dawn' | 'day' | 'dusk';

export interface TimeOfDay {
  readonly key: Period;
  readonly greeting: string;
  readonly icon: string;
}

export function periodOf(hour: number): TimeOfDay {
  if (hour < 5) return { key: 'night', greeting: tr("It's late, get some rest", 'Khuya rồi, nhớ nghỉ ngơi nhé'), icon: '🌙' };
  if (hour < 8) return { key: 'dawn', greeting: tr('Good early morning', 'Chào buổi sáng sớm'), icon: '🌅' };
  if (hour < 11) return { key: 'day', greeting: tr('Good morning', 'Chào buổi sáng'), icon: '☀️' };
  if (hour < 14) return { key: 'day', greeting: tr('Good day', 'Chào buổi trưa'), icon: '☀️' };
  if (hour < 18) return { key: 'dusk', greeting: tr('Good afternoon', 'Chào buổi chiều'), icon: '🌤️' };
  if (hour < 22) return { key: 'dusk', greeting: tr('Good evening', 'Chào buổi tối'), icon: '🌆' };
  return { key: 'night', greeting: tr('Good evening', 'Chào buổi tối'), icon: '🌙' };
}

/** Name of each part of the day (the "Bàn điều khiển" home page labels its sky window with it, plan 08). */
export const PERIOD_NAMES: Readonly<Record<Period, string>> = {
  dawn: tr('Early morning', 'Sáng sớm'),
  day: tr('Daytime', 'Ban ngày'),
  dusk: tr('Evening', 'Chiều tối'),
  night: tr('Night', 'Đêm'),
};
