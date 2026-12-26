// "The island dresses for the season" (plan 17): every scenery the app has, straight from its registry; the first one shown is today's.
// The music key beside it plays the piece of the scenery on screen (web/scenery/music/).
import { html, render } from 'lit';
import { currentScenery } from '../scenery/current.ts';
import { FESTIVALS, SEASONS } from '../scenery/registry.ts';
import type { Scenery } from '../scenery/scenery.ts';
import { applySceneryChoice } from '../shared/appearance.ts';
import type { WatchFrame } from './scene/watch-frame.ts';
import { REST } from './scene/stands.ts';
import { SeasonWeather } from './season-weather.ts';

const TURN_MS = 4200;

const isDark = (): boolean => document.documentElement.dataset['theme'] === 'dark';

/** Returns what to do when light / dark changes: the air has another one for each. */
export function startSeasons(keys: HTMLElement, frame: WatchFrame): () => void {
  const weather = new SeasonWeather(frame.host);
  let worn = currentScenery();

  const air = (): void => weather.show(worn?.air[isDark() ? 'dark' : 'light'] ?? null);
  const show = (): void => {
    render(
      [...SEASONS, ...FESTIVALS].map(
        (s) =>
          html`<button type="button" data-season=${s.id} aria-pressed=${String(s === worn)} @click=${() => choose(s)}>
            <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d=${s.sign} /></svg>${s.name}
          </button>`,
      ),
      keys,
    );
  };
  const choose = (scenery: Scenery): void => {
    if (scenery === worn) return;
    worn = scenery;
    applySceneryChoice(scenery.id); // the music follows it
    frame.wear(scenery);
    frame.turnOnce(REST, TURN_MS);
    air();
    show();
  };

  frame.wear(worn, 0);
  air();
  show();
  // On a narrow window the keys scroll: the one that is on is in sight
  const on = keys.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (on) keys.scrollLeft = on.offsetLeft - keys.offsetLeft - (keys.clientWidth - on.offsetWidth) / 2;
  return air;
}
