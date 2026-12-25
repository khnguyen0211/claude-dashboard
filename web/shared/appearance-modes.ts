// The UIs and colour modes the owner can pick (plan 08), and how a mode becomes the light / dark the CSS reads.
// Pure (no DOM): unit-tested in Node. The DOM side is web/shared/appearance.ts.
import type { ColorMode, Language, UiTheme } from './api-types.ts';
import { tr } from './i18n.ts';

export type { ColorMode, Language, UiTheme };
export type Theme = 'light' | 'dark';

export interface UiThemeChoice {
  readonly value: UiTheme;
  readonly name: string;
  readonly note: string;
}

/** Order = order in the pickers. A new UI = one line here + its stylesheets (plan 08 §2.6). */
export const UI_THEMES: readonly UiThemeChoice[] = [
  { value: 'admin', name: tr('Lighthouse', 'Hải đăng'), note: tr('Default · side menu', 'Mặc định · menu trái') },
  { value: 'sky', name: tr('Sky', 'Bầu trời'), note: tr('Frosted glass', 'Kính mờ') },
  { value: 'console', name: tr('Console', 'Bàn điều khiển'), note: tr('Aluminium · graphite', 'Nhôm · graphite') },
];

export const COLOR_MODES: ReadonlyArray<{ readonly value: ColorMode; readonly name: string }> = [
  { value: 'system', name: tr('System', 'Theo máy') },
  { value: 'light', name: tr('Light', 'Sáng') },
  { value: 'dark', name: tr('Dark', 'Tối') },
];

/** Each language in its own words: whoever needs the other one can read its name. */
export const LANGUAGES: ReadonlyArray<{ readonly value: Language; readonly name: string }> = [
  { value: 'en', name: 'English' },
  { value: 'vi', name: 'Tiếng Việt' },
];

/**
 * What a page the server did not mark becomes (appearance.ts keepOwnStylesheets). Not the owner's default (that is the
 * server's DEFAULT_SETTINGS): the first pages under dashboard/ link "Bầu trời" and "Bàn điều khiển" only.
 */
export const UNMARKED_UI: UiTheme = 'sky';
export const DEFAULT_MODE: ColorMode = 'system';

export const isUiTheme = (v: unknown): v is UiTheme => UI_THEMES.some((t) => t.value === v);
export const isLanguage = (v: unknown): v is Language => LANGUAGES.some((l) => l.value === v);
export const isColorMode = (v: unknown): v is ColorMode => COLOR_MODES.some((m) => m.value === v);

/** "Theo máy" follows Windows; Sáng / Tối force it. An unknown mode (no server, old page) follows Windows. */
export function themeFor(mode: string | undefined, prefersDark: boolean): Theme {
  if (mode === 'light' || mode === 'dark') return mode;
  return prefersDark ? 'dark' : 'light';
}

export const uiName = (ui: UiTheme): string => UI_THEMES.find((t) => t.value === ui)?.name ?? ui;
