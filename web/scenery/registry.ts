// Every scenery there is, and which one is on (plan 13). Festivals come before seasons: on their days "Auto" shows them. Adding one =
// its file in packs/ and its line here.
import type { SceneryChoice } from '../shared/api-types.ts';
import { autumn } from './packs/autumn.ts';
import { christmas } from './packs/christmas.ts';
import { halloween } from './packs/halloween.ts';
import { midAutumn } from './packs/mid-autumn.ts';
import { spring } from './packs/spring.ts';
import { summer } from './packs/summer.ts';
import { tet } from './packs/tet.ts';
import { valentine } from './packs/valentine.ts';
import { winter } from './packs/winter.ts';
import { seaMusic } from './packs/scores/sea.ts';
import type { Scenery, Score } from './scenery.ts';

export type { SceneryChoice };

export const SEASONS: readonly Scenery[] = [spring, summer, autumn, winter];
/** In the order of the year; when two share a day the first one is on (Tet over Valentine). */
export const FESTIVALS: readonly Scenery[] = [tet, valentine, midAutumn, halloween, christmas];
const ALL: readonly Scenery[] = [...FESTIVALS, ...SEASONS];

/** What plays when no scenery is on. */
export const PLAIN_MUSIC: Score = seaMusic;

/** By today's date, or no scenery at all: the two choices that are not a pack. */
export const AUTO = 'auto';
export const OFF = 'off';

export const isSceneryChoice = (v: unknown, all = ALL): v is SceneryChoice => v === AUTO || v === OFF || all.some((s) => s.id === v);

/** null = none: the island as it is all year round. A choice that no longer exists counts as "auto". */
export function sceneryOf(choice: SceneryChoice, date = new Date(), all = ALL): Scenery | null {
  if (choice === OFF) return null;
  return all.find((s) => s.id === choice) ?? all.find((s) => s.when(date)) ?? null;
}
