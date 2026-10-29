// The page's appearance in the browser (plan 08). The server already wrote the chosen UI and colour mode on <html>
// (data-ui, data-mode: src/interfaces/http/appearance-html.ts); this module resolves "Theo máy" into data-theme
// (light | dark, the one attribute the CSS reads), follows Windows while "Theo máy" is chosen, applies a new choice, and
// falls back to the default UI on a page the server did not mark (§2.5).
import { isColorMode, isUiTheme, themeFor, DEFAULT_MODE, DEFAULT_UI, type ColorMode, type UiTheme } from './appearance-modes.ts';

const root = (): HTMLElement => document.documentElement;
const darkQuery = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/** The UI this page was served in (decides the few templates that differ: web/shared/theme-parts.ts). */
export function currentUi(): UiTheme {
  const ui = root().dataset['ui'];
  return isUiTheme(ui) ? ui : DEFAULT_UI;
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
 * no data-ui and still links every UI's stylesheets: it becomes the default UI and keeps only that UI's links, so two UIs
 * are never layered. On a page the server marked this changes nothing (it already removed the other links).
 */
function keepOwnStylesheets(): void {
  const ui = currentUi();
  root().dataset['ui'] = ui;
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-ui]')) if (link.dataset['ui'] !== ui) link.remove();
}

/** Before the first paint (public/dist/appearance-boot.js): one UI's stylesheets, light / dark now and whenever Windows switches. */
export function bootAppearance(): void {
  keepOwnStylesheets();
  resolveTheme();
  darkQuery().addEventListener('change', resolveTheme); // reads data-mode each time: a forced mode ignores Windows
}

/** A new colour mode, at once (no reload). */
export function applyMode(mode: ColorMode): void {
  root().dataset['mode'] = mode;
  resolveTheme();
}
