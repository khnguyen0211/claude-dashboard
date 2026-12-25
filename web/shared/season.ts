// The season the scenery shows (plan 13): the owner's choice, or the one of today's date (northern hemisphere, by month). Pure:
// test/unit/web/season.test.ts.
import type { SeasonChoice } from './api-types.ts';

export type { SeasonChoice };
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASON_CHOICES: readonly SeasonChoice[] = ['auto', 'spring', 'summer', 'autumn', 'winter', 'off'];

export const isSeasonChoice = (v: unknown): v is SeasonChoice => SEASON_CHOICES.some((s) => s === v);

const BY_MONTH: readonly Season[] = [
  'winter',
  'winter',
  'spring',
  'spring',
  'spring',
  'summer',
  'summer',
  'summer',
  'autumn',
  'autumn',
  'autumn',
  'winter',
];

/** null = no season: the island as it is all year round. */
export function seasonOf(choice: SeasonChoice, date = new Date()): Season | null {
  if (choice === 'off') return null;
  return choice === 'auto' ? (BY_MONTH[date.getMonth()] ?? 'spring') : choice;
}

/** The end of the year: coloured lights round the lighthouse, 10 December to 6 January. */
export const isFestive = (date = new Date()): boolean =>
  (date.getMonth() === 11 && date.getDate() >= 10) || (date.getMonth() === 0 && date.getDate() <= 6);
