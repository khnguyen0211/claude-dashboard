// The UIs and colour modes the owner can pick (plan 08), and how a mode becomes the light / dark the CSS reads.
// Pure (no DOM): unit-tested in Node. The DOM side is web/shared/appearance.ts.
import type { ColorMode, UiTheme } from './api-types.ts';

export type { ColorMode, UiTheme };
export type Theme = 'light' | 'dark';

export interface UiThemeChoice {
  readonly value: UiTheme;
  readonly name: string;
  readonly note: string;
}

/** Order = order in the pickers. A new UI = one line here + its stylesheets (plan 08 §2.6). */
export const UI_THEMES: readonly UiThemeChoice[] = [
  { value: 'sky', name: 'Bầu trời', note: 'Mặc định · kính mờ' },
  { value: 'console', name: 'Bàn điều khiển', note: 'Nhôm · graphite' },
];

export const COLOR_MODES: ReadonlyArray<{ readonly value: ColorMode; readonly name: string }> = [
  { value: 'system', name: 'Theo máy' },
  { value: 'light', name: 'Sáng' },
  { value: 'dark', name: 'Tối' },
];

export const DEFAULT_UI: UiTheme = 'sky';
export const DEFAULT_MODE: ColorMode = 'system';

export const isUiTheme = (v: unknown): v is UiTheme => UI_THEMES.some((t) => t.value === v);
export const isColorMode = (v: unknown): v is ColorMode => COLOR_MODES.some((m) => m.value === v);

/** "Theo máy" follows Windows; Sáng / Tối force it. An unknown mode (no server, old page) follows Windows. */
export function themeFor(mode: string | undefined, prefersDark: boolean): Theme {
  if (mode === 'light' || mode === 'dark') return mode;
  return prefersDark ? 'dark' : 'light';
}

export const uiName = (ui: UiTheme): string => UI_THEMES.find((t) => t.value === ui)?.name ?? ui;
