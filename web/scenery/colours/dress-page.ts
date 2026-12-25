// Puts the scenery's colours on the page (plan 13 §4): one stylesheet of its own after tokens.css, holding both light and dark, so that the
// page's own switch keeps working. Before the first paint from appearance-boot.ts; then whenever the choice or the day changes, and
// then the old colours turn into the new ones while the scene does the same (web/admin/scene/lighthouse-scene.ts).
import { currentScenery, SCENERY_ATTRIBUTE } from '../current.ts';
import type { Scenery } from '../scenery.ts';
import { pageColours, plainColours, type Tokens } from './page-colours.ts';

const TURN_MS = 1400;
/** More elements than this: every step of the way would restyle them all, so the old page fades into the new one instead. */
const LONG_PAGE = 3000;
const LOOK_AGAIN_MS = 30_000;

const sheet = new CSSStyleSheet();
let worn: Scenery | null = null;

const coloursOf = (scenery: Scenery | null) => (scenery ? pageColours(scenery) : plainColours());
const rule = (tokens: Tokens): string =>
  Object.entries(tokens)
    .map(([name, value]) => `--${name}:${value}`)
    .join(';');
const frame = (tokens: Tokens): Keyframe => Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value]));

function wear(scenery: Scenery | null): void {
  worn = scenery;
  const { light, dark } = coloursOf(scenery);
  sheet.replaceSync(scenery ? `:root:root{${rule(light)}}:root:root[data-theme="dark"]{${rule(dark)}}` : '');
}

function change(): void {
  const next = currentScenery();
  if (next === worn) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
  if (still) return wear(next);
  if (document.startViewTransition && document.getElementsByTagName('*').length > LONG_PAGE) {
    document.startViewTransition(() => wear(next));
    return;
  }
  const side = document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light';
  const [from, to] = [frame(coloursOf(worn)[side]), frame(coloursOf(next)[side])];
  wear(next);
  document.documentElement.animate([from, to], { duration: TURN_MS, easing: 'ease-in-out', id: 'scenery-colours' });
}

/** Called once per page, before anything is painted. */
export function dressPage(): void {
  // Known as colours, they can be mixed on the way from one scenery to the next
  for (const name of Object.keys(plainColours().light))
    CSS.registerProperty({ name: `--${name}`, syntax: '<color>', inherits: true, initialValue: '#000' });
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  wear(currentScenery());
  new MutationObserver(change).observe(document.documentElement, { attributeFilter: [SCENERY_ATTRIBUTE] });
  setInterval(change, LOOK_AGAIN_MS); // "auto" at midnight
}
