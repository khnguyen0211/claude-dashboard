// Entry of the home page (public/home.html, plan 12). Locked, it asks the server one thing: is there a session.
// Windows Hello opens it in place (web/home/passkey-gate.ts); then the same stores, commands and popups as the managed pages
// fill it. The language, light / dark and scenery chosen while locked travel in the address and are saved once unlocked.
import { ApiClient } from '../shared/api-client.ts';
import { applyMode } from '../shared/appearance.ts';
import { isColorMode, isLanguage, type ColorMode, type Language } from '../shared/appearance-modes.ts';
import { changeLanguage, changeMode } from '../shared/change-appearance.ts';
import { LookKeys } from '../shared/look-keys.ts';
import { changeScenery } from '../scenery/change-scenery.ts';
import { applyScenery } from '../scenery/current.ts';
import { isSceneryChoice, type SceneryChoice } from '../scenery/registry.ts';
import { SceneryKey } from '../scenery/scenery-key.ts';
import '../scenery/music/music-key.ts';
import '../scenery/weather/scenery-weather.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { tr } from '../shared/i18n.ts';
import { wireAccountActions } from '../dashboard/account-actions-wiring.ts';
import { DashboardData } from '../dashboard/dashboard-data.ts';
import { createDashboardStore } from '../dashboard/dashboard-store.ts';
import { LastKnownFiguresCache } from '../dashboard/last-known-figures.ts';
import { LaunchDialog } from '../projects/components/launch-dialog.ts';
import { wireOpenFolder } from '../projects/open-folder.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { PasskeyGate } from './passkey-gate.ts';
import { AdminData } from '../admin/admin-data.ts';
import { wireKeys } from '../admin/admin-keys.ts';
import { createAdminStore } from '../admin/admin-store.ts';
import { switchPair } from '../admin/components/switch-pair.ts';
import '../admin/scene/lighthouse-scene.ts';
import { endTabMemory, recallTab, rememberTab } from '../admin/tab-memory.ts';
import { createHomeSession } from './home-session.ts';
import { WorkspaceHome } from './workspace-home.ts';

const REFRESH_MS = 60_000;

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`page is missing ${selector}`);
  return el;
}

const session = createHomeSession();
const isOpen = () => session.state.lock === 'open';
// The session ended meanwhile: the same page, locked. (While locked a 401 is the gate's own business.)
const api = new ApiClient({ onUnauthorized: () => isOpen() && (endTabMemory(), location.reload()) });
const lastKnown = new LastKnownFiguresCache();
const accounts = createDashboardStore(lastKnown.load());
const projects = createProjectsStore();
const admin = createAdminStore();
const accountsData = new DashboardData(api, accounts, lastKnown);
const projectsData = new ProjectsData(api, projects);
const adminData = new AdminData(api, admin, projects);
const toast = createToast(element('#toast', HTMLElement));
const launcher = element('quick-launcher', QuickLauncher);
const launching = element('launch-dialog', LaunchDialog);

async function loadProjects(): Promise<void> {
  await projectsData.loadProjects();
  await adminData.loadSessions();
}
const actions = wireAccountActions({
  api,
  store: accounts,
  toast,
  reload: (options) => accountsData.loadAccounts(options),
  refreshFigures: (account) => accountsData.refreshFigures(account),
  onSwitched: () => void loadProjects(),
  switchNote: (to) => switchPair(accounts.state, to),
  openFolder: wireOpenFolder({ api, dialog: launching, toast, opened: () => void loadProjects() }),
});

// ---- unlocking ----
/** Saves what was chosen while the page was locked; the address goes back to "/". */
async function saveAskedLook(): Promise<void> {
  const asked = new URLSearchParams(location.search);
  const [language, mode, scenery] = [asked.get('language'), asked.get('mode'), asked.get('scenery')];
  const change = {
    ...(isLanguage(language) ? { language } : {}),
    ...(isColorMode(mode) ? { mode } : {}),
    ...(isSceneryChoice(scenery) ? { scenery } : {}),
  };
  if (!Object.keys(change).length) return;
  try {
    await api.updateSettings(change);
    history.replaceState(null, '', '/');
  } catch (err) {
    toast(tr(`Could not save the appearance: ${errorMessage(err)}`, `Không lưu được giao diện: ${errorMessage(err)}`));
  }
}

async function opened(target = '/'): Promise<void> {
  await saveAskedLook();
  if (target !== '/') return location.assign(target);
  recallTab({ accounts, projects, admin });
  rememberTab({ accounts, projects, admin });
  session.update({ lock: 'open' });
  document.body.dataset['lock'] = 'open';
  launching.init({ api });
  launcher.init({ api, toast, pickAccount: launching.pick, onLaunched: () => void loadProjects() });
  wireKeys();
  const load = () => {
    if (actions.busy() || launcher.isOpen() || launching.isOpen()) return;
    void accountsData.loadAccounts();
    void loadProjects();
  };
  load();
  window.addEventListener('focus', load); // back from the terminal window
  setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
}

const gate = new PasskeyGate(api, {
  asking: (on) => session.update({ lock: on ? 'asking' : 'locked' }),
  unlocked: (target) => void opened(target),
});

// ---- the bar ----
/** Locked: nothing can be saved yet, the choice goes into the address (src/interfaces/http/appearance-html.ts). */
function askedUrl(change: { readonly language?: Language; readonly mode?: ColorMode; readonly scenery?: SceneryChoice }): string {
  const asked = new URLSearchParams(location.search);
  for (const [key, value] of Object.entries(change)) asked.set(key, value);
  return `/?${asked}`;
}
element('look-keys', LookKeys).init({
  setLanguage: (language) => (isOpen() ? void changeLanguage(api, toast, language) : location.assign(askedUrl({ language }))),
  setMode: (mode) => {
    if (isOpen()) return void changeMode(api, toast, mode);
    applyMode(mode);
    history.replaceState(null, '', askedUrl({ mode }));
  },
});
element('scenery-key', SceneryKey).init({
  choose: (scenery) => {
    if (isOpen()) return void changeScenery(api, toast, scenery);
    applyScenery(scenery);
    history.replaceState(null, '', askedUrl({ scenery }));
  },
});
element('#quick-open', HTMLButtonElement).addEventListener('click', () => void launcher.open());
element('#lock', HTMLButtonElement).addEventListener('click', async () => {
  await api.lock().catch(() => {});
  endTabMemory();
  location.assign('/');
});

element('workspace-home', WorkspaceHome).init({ ...actions.view, session, projects, admin, unlock: (target) => void gate.open(target) });
void api.authStatus().then(
  (status) => (status.authenticated ? void opened() : session.update({ lock: 'locked' })),
  () => session.update({ lock: 'locked' }),
);
