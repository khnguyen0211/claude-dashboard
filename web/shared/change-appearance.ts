// Saving a choice of the bar's keys (web/shared/look-keys.ts): light / dark applies at once, another language reloads the page in it
// (plans 08, 12). Saved on the server (POST /api/settings), so every browser and page follows; the other open tabs at once.
import type { ApiClient } from './api-client.ts';
import { announceAppearance, applyMode, applySeason, currentMode, currentSeasonChoice, type AppearanceChange } from './appearance.ts';
import type { ColorMode, Language } from './appearance-modes.ts';
import type { SeasonChoice } from './season.ts';
import { errorMessage, type Toast } from './toast.ts';
import { tr } from './i18n.ts';

const LEAVE_MS = 200;

/** Sáng / Tối / Theo máy: on screen at once, then saved; a refused save puts the previous mode back. */
export async function changeMode(api: ApiClient, toast: Toast, mode: ColorMode): Promise<void> {
  const previous = currentMode();
  applyMode(mode);
  try {
    await api.updateSettings({ mode });
  } catch (err) {
    applyMode(previous);
    toast(tr(`Could not save the colour: ${errorMessage(err)}`, `Không lưu được màu: ${errorMessage(err)}`));
    return;
  }
  announceAppearance({ mode });
}

/** Another season, or none: on screen at once, then saved; a refused save puts the previous one back (plan 13). */
export async function changeSeason(api: ApiClient, toast: Toast, season: SeasonChoice): Promise<void> {
  const previous = currentSeasonChoice();
  applySeason(season);
  try {
    await api.updateSettings({ season });
  } catch (err) {
    applySeason(previous);
    toast(tr(`Could not save the season: ${errorMessage(err)}`, `Không lưu được mùa: ${errorMessage(err)}`));
    return;
  }
  announceAppearance({ season });
}

/** Another language: saved first, then the page comes back in it (the server writes every fixed text, web/shared/i18n.ts). */
export async function changeLanguage(api: ApiClient, toast: Toast, next: Language): Promise<void> {
  try {
    await api.updateSettings({ language: next });
  } catch (err) {
    toast(tr(`Could not change the language: ${errorMessage(err)}`, `Không đổi được ngôn ngữ: ${errorMessage(err)}`));
    return;
  }
  reloadInto({ language: next });
}

/** The page fades out and reloads in the saved choice; the other open tabs follow. */
function reloadInto(change: AppearanceChange): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('ui-leaving'); // before announcing: this page reloads on its own timing
  announceAppearance(change);
  setTimeout(() => location.reload(), still ? 0 : LEAVE_MS);
}
