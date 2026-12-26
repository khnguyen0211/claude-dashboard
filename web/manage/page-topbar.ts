// The bar's keys, wired the same way on every managed page: Ctrl K opens the project launcher, the sliders open "Settings", the lock
// ends the session, EN | VI and the sun / moon change the look (web/shared/look-keys.ts), the last sign the scenery (web/scenery/). The account chip is a component
// of its own (<account-chip>, web/projects/components/account-chip.ts).
import type { ApiClient } from '../shared/api-client.ts';
import { changeLanguage, changeMode } from '../shared/change-appearance.ts';
import { LookKeys } from '../shared/look-keys.ts';
import { changeScenery } from '../scenery/change-scenery.ts';
import { SceneryKey } from '../scenery/scenery-key.ts';
import '../scenery/music/music-key.ts';
import '../scenery/weather/scenery-weather.ts';
import type { Toast } from '../shared/toast.ts';

interface Opens {
  open(): void | Promise<void>;
}

export interface TopbarDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  /** Ctrl K (web/shared/quick-launcher.ts). */
  readonly launcher: Opens;
  /** "Settings" (web/projects/components/settings-dialog.ts). */
  readonly settings: Opens;
  /** Before the page is left for the locked home page (forget what this tab kept). */
  readonly locked?: () => void;
}

function button(id: string): HTMLButtonElement {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLButtonElement)) throw new Error(`top bar is missing #${id}`);
  return el;
}

export function wireTopbar({ api, toast, launcher, settings, locked }: TopbarDeps): void {
  button('quick-open').addEventListener('click', () => void launcher.open());
  button('settings').addEventListener('click', () => void settings.open());
  button('lock').addEventListener('click', async () => {
    await api.lock().catch(() => {});
    locked?.();
    location.href = '/';
  });
  const keys = document.querySelector('look-keys');
  if (!(keys instanceof LookKeys)) throw new Error('page is missing <look-keys>');
  const scenery = document.querySelector('scenery-key');
  if (!(scenery instanceof SceneryKey)) throw new Error('page is missing <scenery-key>');
  scenery.init({ choose: (choice) => void changeScenery(api, toast, choice) });
  keys.init({ setLanguage: (l) => void changeLanguage(api, toast, l), setMode: (mode) => void changeMode(api, toast, mode) });
}
