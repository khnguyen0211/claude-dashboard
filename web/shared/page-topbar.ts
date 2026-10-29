// The top bar's keys, wired the same way on every managed page (Accounts, Projects, a project's page; plan 08 Q5: the
// three top bars are identical): Ctrl K opens the project launcher, the gear opens "Cài đặt", the lock ends the session.
// The account chip is a component of its own (<account-chip>, web/projects/components/account-chip.ts).
import type { ApiClient } from './api-client.ts';

interface Opens {
  open(): void | Promise<void>;
}

export interface TopbarDeps {
  readonly api: ApiClient;
  /** Ctrl K (web/shared/quick-launcher.ts). */
  readonly launcher: Opens;
  /** "Cài đặt" (web/projects/components/settings-dialog.ts). */
  readonly settings: Opens;
}

function button(id: string): HTMLButtonElement {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLButtonElement)) throw new Error(`top bar is missing #${id}`);
  return el;
}

export function wireTopbar({ api, launcher, settings }: TopbarDeps): void {
  button('quick-open').addEventListener('click', () => void launcher.open());
  button('settings').addEventListener('click', () => void settings.open());
  button('lock').addEventListener('click', async () => {
    await api.lock().catch(() => {});
    location.href = '/';
  });
}
