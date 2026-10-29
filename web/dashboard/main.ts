// Entry of the dashboard page (/manage/): creates the ApiClient, the store and the account commands,
// hands them to the components in index.html, and decides when to reload (the panel's ↻, window focus, a
// slow timer that never disturbs a popup or a login in progress).
import { ApiClient } from '../shared/api-client.ts';
import { createToast } from '../shared/toast.ts';
import { createAccountCommands } from './account-commands.ts';
import type { AccountsViewDeps } from './components/accounts-view.ts';
import { ActiveAccount } from './components/active-account.ts';
import { OtherAccounts } from './components/other-accounts.ts';
import { CompatibilityBanner } from './components/compatibility-banner.ts';
import { ConnectAccountDialog } from './components/connect-account-dialog.ts';
import { DeleteAccountDialog } from './components/delete-account-dialog.ts';
import { ProjectMemoryDialog } from './components/project-memory-dialog.ts';
import { ProjectMemorySection } from './components/project-memory-section.ts';
import { SwitchAccountDialog } from './components/switch-account-dialog.ts';
import { TokenUsageSection } from './components/token-usage-section.ts';
import { PAGE_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { DashboardData } from './dashboard-data.ts';
import { createDashboardStore, setOpen, workDir } from './dashboard-store.ts';
import { LastKnownFiguresCache } from './last-known-figures.ts';
import { LoginFlows } from './login-flows.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { wireTopbar } from '../shared/page-topbar.ts';
import { AccountChip } from '../projects/components/account-chip.ts';
import { SettingsDialog } from '../projects/components/settings-dialog.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';

const REFRESH_MS = 60_000;

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`dashboard page is missing ${selector}`);
  return el;
}

const api = new ApiClient();
const lastKnown = new LastKnownFiguresCache();
const store = createDashboardStore(lastKnown.load()); // previous visit's figures: on screen at once, dimmed
const data = new DashboardData(api, store, lastKnown);
const toast = createToast(element('#toast', HTMLElement));

const connectDialog = element('connect-account-dialog', ConnectAccountDialog);
const deleteDialog = element('delete-account-dialog', DeleteAccountDialog);
const switchDialog = element('switch-account-dialog', SwitchAccountDialog);
const memoryDialog = element('project-memory-dialog', ProjectMemoryDialog);
const quickLauncher = element('quick-launcher', QuickLauncher); // Ctrl+K: open a project from this page too
const settingsDialog = element('settings-dialog', SettingsDialog);
const dialogs = [connectDialog, deleteDialog, switchDialog, memoryDialog, quickLauncher, settingsDialog];
// The top bar is the Projects page's (plan 08 Q5): its account chip and "Cài đặt" read the Projects page's store
const topbarStore = createProjectsStore();
const topbarData = new ProjectsData(api, topbarStore);

const reload = (options?: { fresh?: boolean }) => data.loadAccounts(options);
const logins = new LoginFlows({
  api,
  store,
  toast,
  onDone: async (id) => {
    if (!(await connectDialog.onLoginDone(id))) await reload(); // the connect popup takes its own draft over
  },
});

const commands = createAccountCommands({
  api,
  toast,
  logins,
  workDir: () => workDir.load(), // the field in the active account's panel (account-hero.ts)
  reload,
  openSwitch: (a) => void switchDialog.open(a),
  openDelete: (a) => void deleteDialog.open(a, store.state.usage.get(a.id)),
  confirm: (question) => window.confirm(question),
});

element('compatibility-banner', CompatibilityBanner).init({ store });
element('token-usage-section', TokenUsageSection).init({ store });
startAmbientSky(element('#sky', HTMLCanvasElement), PAGE_SKY);
const accountsDeps: AccountsViewDeps = {
  store,
  commands,
  toast,
  login: {
    submitCode: (id, code) => void logins.submitCode(id, code).catch((err: Error) => toast(`Lỗi: ${err.message}`)),
    cancel: (id) => void logins.cancel(id).catch((err: Error) => toast(`Lỗi: ${err.message}`)),
    dismiss: (id) => logins.dismiss(id),
  },
  onConnect: () => void connectDialog.open(),
  refreshFigures: (account) => data.refreshFigures(account),
};
element('active-account', ActiveAccount).init(accountsDeps);
element('other-accounts', OtherAccounts).init(accountsDeps);
element('project-memory-section', ProjectMemorySection).init({
  store,
  onEnable: () => void memoryDialog.open('enable'),
  onDisable: (root) => void memoryDialog.open('disable', root),
});
connectDialog.init({
  api,
  store,
  toast,
  logins,
  onSaved: (id) => {
    setOpen(store, id, true); // show the new account expanded
    void reload();
  },
});
deleteDialog.init({
  api,
  toast,
  onDone: (id) => {
    setOpen(store, id, false);
    void reload();
  },
});
switchDialog.init({
  api,
  toast,
  onDone: () => {
    void reload({ fresh: true });
    void topbarData.loadAccount();
  },
});
quickLauncher.init({ api, toast });
memoryDialog.init({ api, store, toast, onDone: () => void data.loadProjects() });

// Top bar
element('account-chip', AccountChip).init({ store: topbarStore });
// The chip shows the figures this page just read, not the ones it found when it opened
let chipLimits = store.state.limits;
store.subscribe(({ limits }) => {
  if (limits === chipLimits) return;
  chipLimits = limits;
  void topbarData.loadAccount();
});
settingsDialog.init({ api, store: topbarStore, toast });
wireTopbar({ api, launcher: quickLauncher, settings: settingsDialog });

// Auto refresh must not wipe what the owner is doing (a login, an open popup)
const autoLoad = () => {
  if (logins.hasActive() || dialogs.some((d) => d.isOpen())) return;
  void reload();
  void data.loadProjects();
  void topbarData.loadAccount();
};
// Refresh when returning from the terminal window, plus a slow periodic refresh
window.addEventListener('focus', autoLoad);
setInterval(autoLoad, REFRESH_MS);
void reload();
void data.loadProjects();
void data.loadCompatibility();
void topbarData.loadAccount();
void topbarData.loadSettings();
