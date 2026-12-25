// The page's appearance in the browser (plan 08). The server already wrote the chosen UI and colour mode on <html>
// (data-ui, data-mode: src/interfaces/http/appearance-html.ts); this module resolves "Theo máy" into data-theme
// (light | dark, the one attribute the CSS reads), follows Windows while "Theo máy" is chosen, applies a new choice, tells
// the other open tabs about it, and falls back to UNMARKED_UI on a page the server did not mark (§2.5).
import {
  isColorMode,
  isUiTheme,
  themeFor,
  DEFAULT_MODE,
  UNMARKED_UI,
  type ColorMode,
  type Language,
  type UiTheme,
} from './appearance-modes.ts';

const root = (): HTMLElement => document.documentElement;
const darkQuery = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/** The UI this page was served in (decides the few templates that differ: web/shared/theme-parts.ts). */
export function currentUi(): UiTheme {
  const ui = root().dataset['ui'];
  return isUiTheme(ui) ? ui : UNMARKED_UI;
}

export function currentMode(): ColorMode {
  const mode = root().dataset['mode'];
  return isColorMode(mode) ? mode : DEFAULT_MODE;
}

function resolveTheme(): void {
  root().dataset['theme'] = themeFor(root().dataset['mode'], darkQuery().matches);
}

/**
 * A page that did not go through the server (plan 08 §2.5: a server started before plan 08, a file opened directly) has
 * no data-ui and still links every UI's stylesheets: it becomes UNMARKED_UI and keeps only that UI's links, so two UIs
 * are never layered. On a page the server marked this changes nothing (it already removed the other links).
 */
function keepOwnStylesheets(): void {
  const ui = currentUi();
  root().dataset['ui'] = ui;
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-ui]')) if (link.dataset['ui'] !== ui) link.remove();
}

/** Fired on document when the colour mode on screen changed (open pickers re-render their checked choice). */
export const APPEARANCE_CHANGED = 'appearance-changed';

function setMode(mode: ColorMode): void {
  root().dataset['mode'] = mode;
  resolveTheme();
  document.dispatchEvent(new Event(APPEARANCE_CHANGED));
}

/**
 * A new colour mode, at once (no reload). In "Hải đăng" the new colours rise over the page like the tide (plan 12: a view
 * transition, public/admin/admin-controls.css); elsewhere, or with less motion asked for, they are simply there.
 */
export function applyMode(mode: ColorMode): void {
  const changes = themeFor(mode, darkQuery().matches) !== root().dataset['theme'];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (currentUi() !== 'admin' || !changes || still || !document.startViewTransition) return setMode(mode);
  root().dataset['pass'] = 'theme';
  const done = () => delete root().dataset['pass'];
  document.startViewTransition(() => setMode(mode)).finished.then(done, done);
}

// The other open tabs of the app follow a saved choice at once (decision 63): BroadcastChannel reaches every page of this
// origin in this browser. Other browsers get it from the server at their next load.
const CHANNEL = 'cad-appearance';

export interface AppearanceChange {
  readonly ui?: UiTheme;
  readonly mode?: ColorMode;
  readonly language?: Language;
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

/** Another UI reloads this page in it (each UI loads only its own stylesheets); another mode is applied as is. */
function followOtherTabs(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  new BroadcastChannel(CHANNEL).addEventListener('message', ({ data }: MessageEvent<AppearanceChange>) => {
    const leaving = root().classList.contains('ui-leaving'); // this page is already reloading into it
    const otherLanguage = data?.language !== undefined && data.language !== root().lang;
    if (((isUiTheme(data?.ui) && data.ui !== currentUi()) || otherLanguage) && !leaving) location.reload();
    else if (isColorMode(data?.mode) && data.mode !== currentMode()) applyMode(data.mode);
  });
}

/** Before the first paint (public/dist/appearance-boot.js): one UI's stylesheets, light / dark now and whenever Windows
 *  switches, and the other tabs' choices from now on. */
export function bootAppearance(): void {
  keepOwnStylesheets();
  resolveTheme();
  darkQuery().addEventListener('change', resolveTheme); // reads data-mode each time: a forced mode ignores Windows
  followOtherTabs();
}
