// Entry of the dashboard page (/manage/): creates the ApiClient, the store and the account commands,
// hands them to the components in index.html, and decides when to reload (the panel's ↻, window focus, a
// slow timer that never disturbs a popup or a login in progress).
import { ApiClient } from '../shared/api-client.ts';
import { createToast } from '../shared/toast.ts';
import { wireAccountActions } from './account-actions-wiring.ts';
import { ActiveAccount } from './components/active-account.ts';
import { OtherAccounts } from './components/other-accounts.ts';
import { CompatibilityBanner } from './components/compatibility-banner.ts';
import { ProjectMemoryDialog } from './components/project-memory-dialog.ts';
import { ProjectMemorySection } from './components/project-memory-section.ts';
import { TokenUsageSection } from './components/token-usage-section.ts';
import { UsageContributorsSection } from './components/usage-contributors-section.ts';
import { PAGE_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { DashboardData } from './dashboard-data.ts';
import { createDashboardStore } from './dashboard-store.ts';
import { LastKnownFiguresCache } from './last-known-figures.ts';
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

const memoryDialog = element('project-memory-dialog', ProjectMemoryDialog);
const quickLauncher = element('quick-launcher', QuickLauncher); // Ctrl+K: open a project from this page too
const settingsDialog = element('settings-dialog', SettingsDialog);
const dialogs = [memoryDialog, quickLauncher, settingsDialog];
// The top bar is the Projects page's (plan 08 Q5): its account chip and "Cài đặt" read the Projects page's store
const topbarStore = createProjectsStore();
const topbarData = new ProjectsData(api, topbarStore);

const accounts = wireAccountActions({
  api,
  store,
  toast,
  reload: (options) => data.loadAccounts(options),
  refreshFigures: (account) => data.refreshFigures(account),
  onSwitched: () => void topbarData.loadAccount(),
});

element('compatibility-banner', CompatibilityBanner).init({ store });
element('token-usage-section', TokenUsageSection).init({ store });
element('usage-contributors-section', UsageContributorsSection).init({ store });
startAmbientSky(element('#sky', HTMLCanvasElement), PAGE_SKY);
element('active-account', ActiveAccount).init(accounts.view);
element('other-accounts', OtherAccounts).init(accounts.view);
element('project-memory-section', ProjectMemorySection).init({
  store,
  onEnable: () => void memoryDialog.open('enable'),
  onDisable: (root) => void memoryDialog.open('disable', root),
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
wireTopbar({ api, toast, launcher: quickLauncher, settings: settingsDialog });

// Auto refresh must not wipe what the owner is doing (a login, an open popup)
const autoLoad = () => {
  if (accounts.busy() || dialogs.some((d) => d.isOpen())) return;
  void data.loadAccounts();
  void data.loadProjects();
  void topbarData.loadAccount();
};
// Refresh when returning from the terminal window, plus a slow periodic refresh
window.addEventListener('focus', autoLoad);
setInterval(autoLoad, REFRESH_MS);
void data.loadAccounts();
void data.loadProjects();
void data.loadCompatibility();
void topbarData.loadAccount();
void topbarData.loadSettings();
