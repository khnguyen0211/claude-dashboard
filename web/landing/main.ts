// The landing page (plan 17): one night on watch. Builds the four pictures, says what each part of the page does to them, and wires the
// language and light / dark keys of the app: here another language is another page, and this browser remembers light or dark.
import '../scenery/music/music-key.ts';
import { applyMode } from '../shared/appearance.ts';
import type { LookKeys } from '../shared/look-keys.ts';
import '../shared/look-keys.ts';
import { startAccountCards } from './account-cards.ts';
import { startArrivals, startBar } from './arrivals.ts';
import { startCopyKey } from './copy-key.ts';
import { keepMode } from './kept-mode.ts';
import { startNight } from './night.ts';
import { wayOfThisVisit } from './kept-visit.ts';
import { approachOf, byEye } from './scene/approach.ts';
import { BEFORE, CLOSE, MORNING, NIGHT, OPENING, REST, SEASON } from './scene/stands.ts';
import { WatchStage } from './scene/watch-stage.ts';
import { NARROW, roomIn } from './rooms.ts';
import { startSeasons } from './seasons.ts';

const LIGHT_MS = 3600;
const HAND_OVER_MS = 3400;
/** The word of the lamp begins to glow when the lamp is lit this far. */
const LIT = 0.02;

const root = document.documentElement;
function need<T extends HTMLElement = HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`the landing page has no ${selector}`);
  return el;
}

const bar = need('.bar');
const hours = () => (root.dataset['theme'] === 'dark' ? { opening: OPENING.hour, season: SEASON.hour } : MORNING);

// The opening (plan 20): from the dark sea to the island. On the way the light comes up, the lamp is lit (and its word in the heading) and
// the beam goes round once
const way = wayOfThisVisit();
need('.opening').dataset['way'] = way;
const approach = approachOf(way, matchMedia(NARROW).matches);
const stage = new WatchStage(() => {
  opening.go({ open: 1, turn: REST }, LIGHT_MS, approach.lampMs);
  if (opening.come === 1) return opening.set({ z: OPENING.z, hour: hours().opening }); // nobody sees it come: it is there
  opening.go({ hour: hours().opening }, approach.travelMs, 200);
  opening.go({ z: OPENING.z }, approach.travelMs, 200, byEye);
});
const opening = stage.frame(
  need('#opening-scene'),
  { ...OPENING, z: OPENING.z + approach.far, hour: hours().opening - BEFORE, open: 0, turn: REST - 1 },
  () => roomIn(need('.opening'), { bar, under: need('.keys'), over: need('.dock') }),
);
opening.coming = { ms: approach.comeMs, dim: true };
opening.onStep = ({ open }) => need('.opening').classList.toggle('is-lit', open > LIT);
const night = stage.frame(need('#night-scene'), NIGHT[0] ?? OPENING);
const season = stage.frame(need('#season-scene'), { ...SEASON, hour: hours().season }, () =>
  roomIn(need('#seasons'), { bar, under: need('.seasons-text'), over: need('.season-bar') }),
);
stage.frame(need('#close-scene'), CLOSE, () => roomIn(need('.close'), { under: need('.close .key'), over: need('.legal') }));

/** The light goes round, and over the sentence that says what has changed. */
function handOver(): void {
  opening.turnOnce(REST, HAND_OVER_MS);
  const section = need('.opening');
  section.classList.remove('is-passing');
  void section.offsetWidth; // from the start again, also when it was still passing
  section.classList.add('is-passing');
}
startAccountCards(need('#card-now'), need('#card-others'), handOver);
startNight(need('#night'), night);
const otherAir = startSeasons(need('#season-keys'), season);
startCopyKey(need('#copy-install'), need('#install-code'));
startArrivals();
startBar(bar);

need<LookKeys>('look-keys').init({
  // Each language is a page of its own; the reader stays at the same part
  setLanguage: () => location.assign(`${need<HTMLAnchorElement>('#other-language').href}${location.hash}`),
  setMode: (mode) => {
    keepMode(mode);
    applyMode(mode);
  },
});
new MutationObserver(() => {
  opening.set({ hour: hours().opening });
  season.set({ hour: hours().season });
  otherAir();
  stage.touch();
}).observe(root, { attributeFilter: ['data-theme'] });
