// The colour modes and languages the owner can pick (plans 08, 12), and how a mode becomes the light / dark the CSS reads.
// Pure (no DOM): unit-tested in Node. The DOM side is web/shared/appearance.ts.
import type { ColorMode, Language } from './api-types.ts';

export type { ColorMode, Language };
export type Theme = 'light' | 'dark';

export const DEFAULT_MODE: ColorMode = 'system';

export const isColorMode = (v: unknown): v is ColorMode => v === 'system' || v === 'light' || v === 'dark';
export const isLanguage = (v: unknown): v is Language => v === 'en' || v === 'vi';

/** "system" follows Windows; light / dark force it. An unknown mode (no server, old page) follows Windows. */
export function themeFor(mode: string | undefined, prefersDark: boolean): Theme {
  if (mode === 'light' || mode === 'dark') return mode;
  return prefersDark ? 'dark' : 'light';
}
