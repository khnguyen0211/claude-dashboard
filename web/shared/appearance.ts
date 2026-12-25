// The page's light / dark in the browser (plan 08). The server already wrote the saved colour mode on <html> (data-mode:
// src/interfaces/http/appearance-html.ts); this module resolves it into data-theme (light | dark, the one attribute the CSS
// reads), follows Windows until the owner chooses, applies a new choice and tells the other open tabs about it.
import { isColorMode, themeFor, DEFAULT_MODE, type ColorMode, type Language } from './appearance-modes.ts';
import { isSeasonChoice, seasonOf, type Season, type SeasonChoice } from './season.ts';

const root = (): HTMLElement => document.documentElement;
const darkQuery = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

export function currentMode(): ColorMode {
  const mode = root().dataset['mode'];
  return isColorMode(mode) ? mode : DEFAULT_MODE;
}

export function currentSeasonChoice(): SeasonChoice {
  const season = root().dataset['season'];
  return isSeasonChoice(season) ? season : 'auto';
}

/** The season on screen, or null: none (plan 13). */
export const currentSeason = (): Season | null => seasonOf(currentSeasonChoice());

/** Another season, at once: the scene and the weather watch data-season. */
export function applySeason(choice: SeasonChoice): void {
  root().dataset['season'] = choice;
}

function resolveTheme(): void {
  root().dataset['theme'] = themeFor(root().dataset['mode'], darkQuery().matches);
}

function setMode(mode: ColorMode): void {
  root().dataset['mode'] = mode;
  resolveTheme();
}

/**
 * A new colour mode, at once (no reload): the new colours rise over the page like the tide (plan 12: a view transition,
 * public/styles/controls.css); with less motion asked for they are simply there.
 */
export function applyMode(mode: ColorMode): void {
  const changes = themeFor(mode, darkQuery().matches) !== root().dataset['theme'];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!changes || still || !document.startViewTransition) return setMode(mode);
  root().dataset['pass'] = 'theme';
  const done = () => delete root().dataset['pass'];
  document.startViewTransition(() => setMode(mode)).finished.then(done, done);
}

// The other open tabs of the app follow a saved choice at once (decision 63): BroadcastChannel reaches every page of this
// origin in this browser. Other browsers get it from the server at their next load.
const CHANNEL = 'cad-appearance';

export interface AppearanceChange {
  readonly mode?: ColorMode;
  readonly language?: Language;
  readonly season?: SeasonChoice;
}

/** After a choice was saved: tell the other tabs (the sender's own boot listener sees nothing new and does nothing). */
export function announceAppearance(change: AppearanceChange): void {
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage(change);
    channel.close();
  } catch {
    // no BroadcastChannel: the other tabs follow at their next load (the choice is on the server)
  }
}

/** Another language reloads this page in it; another mode is applied as is. */
function followOtherTabs(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  new BroadcastChannel(CHANNEL).addEventListener('message', ({ data }: MessageEvent<AppearanceChange>) => {
    const leaving = root().classList.contains('ui-leaving'); // this page is already reloading into it
    const otherLanguage = data?.language !== undefined && data.language !== root().lang;
    if (isSeasonChoice(data?.season)) applySeason(data.season);
    if (otherLanguage && !leaving) location.reload();
    else if (isColorMode(data?.mode) && data.mode !== currentMode()) applyMode(data.mode);
  });
}

/** Before the first paint (public/dist/appearance-boot.js): light / dark now and whenever Windows switches, and the other
 *  tabs' choices from now on. */
export function bootAppearance(): void {
  resolveTheme();
  darkQuery().addEventListener('change', resolveTheme); // reads data-mode each time: a forced mode ignores Windows
  followOtherTabs();
}
