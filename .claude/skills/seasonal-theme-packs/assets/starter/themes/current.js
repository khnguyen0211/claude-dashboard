// The theme on this page now: ONE attribute, <html data-scenery>, holds the choice. Whoever shows something watches it; nobody calls
// anybody, and no page reloads. Kept in localStorage here; an app with a server writes the attribute into the HTML instead.
import { AUTO, isSceneryChoice, sceneryOf } from './registry.js';

export const SCENERY_ATTRIBUTE = 'data-scenery';
const KEY = 'scenery.v1';

export function currentChoice() {
  const choice = document.documentElement.dataset['scenery'];
  return isSceneryChoice(choice) ? choice : AUTO;
}

let known = null;

/** Asked at every frame: worked out again only for another choice or another day. */
export function currentScenery() {
  const [choice, now] = [currentChoice(), new Date()];
  const key = `${choice} ${now.toDateString()}`;
  if (known?.key !== key) known = { key, scenery: sceneryOf(choice, now) };
  return known.scenery;
}

export function chooseScenery(choice) {
  document.documentElement.dataset['scenery'] = choice;
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // blocked storage: for this page only
  }
}

/** Before the first paint. */
export function restoreScenery() {
  try {
    const kept = localStorage.getItem(KEY);
    if (isSceneryChoice(kept)) document.documentElement.dataset['scenery'] = kept;
  } catch {
    // blocked storage: "auto"
  }
}
