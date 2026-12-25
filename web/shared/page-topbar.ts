// The top bar's keys, wired the same way on every managed page (Accounts, Projects, a project's page; plan 08 Q5: the
// three top bars are identical): Ctrl K opens the project launcher, the sliders open "Cài đặt", the lock ends the
// session; plus the "Giao diện" key fixed in the screen's top right corner, as on the home page (decision 63). The
// account chip is a component of its own (<account-chip>, web/projects/components/account-chip.ts).
import type { ApiClient } from './api-client.ts';
import { AppearanceMenu } from './appearance-menu.ts';
import { changeLanguage, changeMode } from './appearance-picker.ts';
import { LookKeys } from './look-keys.ts';
import type { Toast } from './toast.ts';

interface Opens {
  open(): void | Promise<void>;
}

export interface TopbarDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  /** Ctrl K (web/shared/quick-launcher.ts). */
  readonly launcher: Opens;
  /** "Cài đặt" (web/projects/components/settings-dialog.ts). */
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
  const keys = document.querySelector('look-keys'); // "Hải đăng" only
  if (keys instanceof LookKeys) {
    keys.init({ setLanguage: (l) => void changeLanguage(api, toast, l), setMode: (mode) => void changeMode(api, toast, mode) });
  }
  const menu = document.querySelector('appearance-menu');
  if (!(menu instanceof AppearanceMenu)) throw new Error('page is missing <appearance-menu>');
  // A managed page has a session; if it ended meanwhile, "Mở khoá" goes to the home page's Windows Hello gate
  menu.init({ api, unlock: () => location.assign('/') });
}
