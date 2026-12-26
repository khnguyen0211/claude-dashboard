// Where the island may stand in each picture of the landing page (plan 17): between the bar or the words above it and the cards or keys below.
// Measured from the page itself, so that no window, language or font size puts the tower behind a word or a card.
import type { Room } from './scene/watch-uniforms.ts';

/** Below this width the words stand above the island, not beside it (landing/styles/). */
export const NARROW = '(max-width: 900px)';
const AIR = 14;

/** From the top of `section`, without the movement of a block that is still arriving. */
function topIn(section: HTMLElement, el: HTMLElement): number {
  let top = 0;
  for (let at: HTMLElement | null = el; at && at !== section; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
  return top;
}

/** `under` = the last words above the island on a narrow window; `over` = what stands below it. */
export function roomIn(
  section: HTMLElement,
  { bar, under, over }: { readonly bar?: HTMLElement; readonly under: HTMLElement; readonly over: HTMLElement },
): Room {
  const centred = matchMedia(NARROW).matches;
  const height = section.clientHeight || 1;
  const top = centred ? topIn(section, under) + under.offsetHeight : (bar?.offsetHeight ?? 0);
  return { centred, top: (top + AIR) / height, bottom: (height - topIn(section, over) + AIR / 2) / height };
}
