// Every pack there is, and which one is on. Festivals come before seasons: on their days "auto" shows them.
// Adding one = its file in packs/ and its line here. Nothing else changes.
import { midAutumn } from './packs/mid-autumn.js';
import { spring } from './packs/spring.js';
import { valentine } from './packs/valentine.js';
import { winter } from './packs/winter.js';

export const SEASONS = [spring, winter]; // summer and autumn: yours to write
/** In the order of the year; when two share a day the first one is on. */
export const FESTIVALS = [valentine, midAutumn];
const ALL = [...FESTIVALS, ...SEASONS];

/** By today's date, or none at all: the two choices that are not a pack. */
export const AUTO = 'auto';
export const OFF = 'off';

export const isSceneryChoice = (v, all = ALL) => v === AUTO || v === OFF || all.some((s) => s.id === v);

/** null = none: the plain design. A choice that no longer exists counts as "auto". */
export function sceneryOf(choice, date = new Date(), all = ALL) {
  if (choice === OFF) return null;
  return all.find((s) => s.id === choice) ?? all.find((s) => s.when(date)) ?? null;
}
