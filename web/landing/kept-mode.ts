// Light or dark on the landing page (plan 17): there is no server to remember it, so this browser does.
import { isColorMode, type ColorMode } from '../shared/appearance-modes.ts';

const KEY = 'landing.mode';

export function keptMode(): ColorMode | null {
  try {
    const mode = localStorage.getItem(KEY);
    return isColorMode(mode) ? mode : null;
  } catch {
    return null; // blocked storage: the page's own evening
  }
}

export function keepMode(mode: ColorMode): void {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // blocked storage: only until the page is left
  }
}
