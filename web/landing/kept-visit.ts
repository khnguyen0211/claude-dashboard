// Whether this tab has seen the opening (plan 20): a reload or the other language gets the short way. A new tab starts anew.
import type { Way } from './scene/approach.ts';

const KEY = 'landing.opening';

/** The way for this visit; from now on the opening counts as seen. */
export function wayOfThisVisit(): Way {
  try {
    const seen = sessionStorage.getItem(KEY) !== null;
    sessionStorage.setItem(KEY, 'seen');
    return seen ? 'again' : 'first';
  } catch {
    return 'first'; // blocked storage: nothing is known, so the whole way
  }
}
