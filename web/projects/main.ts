// Entry of the Projects page (/manage/projects/): creates the ApiClient and the store, wires the components
// in index.html, opens terminals, and reloads when the owner comes back to the tab and every 30 s
// (decision 39) — never while a popup is open.
import { ApiClient } from '../shared/api-client.ts';
import type { ProjectView } from '../shared/api-types.ts';
import { PAGE_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { AccountChip } from './components/account-chip.ts';
import { ProjectFormDialog } from './components/project-form-dialog.ts';
import { ProjectList } from './components/project-list.ts';
import { TerminalSettingsDialog } from './components/terminal-settings-dialog.ts';
import { ProjectsData } from './projects-data.ts';
import { createProjectsStore } from './projects-store.ts';

const REFRESH_MS = 30_000;

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`projects page is missing ${selector}`);
  return el;
}

const api = new ApiClient();
const store = createProjectsStore();
const data = new ProjectsData(api, store);
const toast = createToast(element('#toast', HTMLElement));
const form = element('project-form-dialog', ProjectFormDialog);
const settings = element('terminal-settings-dialog', TerminalSettingsDialog);
const launcher = element('quick-launcher', QuickLauncher);

/** A new conversation in the project's folder (to continue one, the owner picks it on the project's page). */
async function launch(p: ProjectView): Promise<void> {
  const key = `${p.id}:new`;
  store.update((s) => ({ busy: new Set([...s.busy, key]) }));
  try {
    toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'new' })));
  } catch (err) {
    toast(`Không mở được ${p.name}: ${errorMessage(err)}`);
  } finally {
    store.update((s) => ({ busy: new Set([...s.busy].filter((k) => k !== key)) }));
    void data.loadProjects(); // "Lần cuối" moves to now
  }
}

startAmbientSky(element('#sky', HTMLCanvasElement), PAGE_SKY);
element('account-chip', AccountChip).init({ store });
element('project-list', ProjectList).init({
  store,
  launch: (p) => void launch(p),
  edit: (p) => void form.open(p),
  add: (path) => void form.open(null, path),
  retry: () => void data.loadProjects(),
});
form.init({
  api,
  store,
  toast,
  onDone: () => {
    void data.loadProjects();
    void data.loadSuggestions();
  },
});
settings.init({ api, store, toast });
launcher.init({ api, toast, onLaunched: () => void data.loadProjects() });

element('#quick-open', HTMLButtonElement).addEventListener('click', () => void launcher.open());
element('#settings', HTMLButtonElement).addEventListener('click', () => settings.open());
element('#lock', HTMLButtonElement).addEventListener('click', async () => {
  await api.lock().catch(() => {});
  location.href = '/';
});

const popupOpen = () => [form, settings, launcher].some((d) => d.isOpen());
const autoLoad = () => {
  if (!popupOpen()) data.refresh();
};
window.addEventListener('focus', autoLoad); // back from the terminal window
setInterval(autoLoad, REFRESH_MS);
data.refresh();
void data.loadSuggestions();
void data.loadSettings();
