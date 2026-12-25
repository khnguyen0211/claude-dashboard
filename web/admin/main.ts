// Entry of the pages of "Hải đăng" that show tables (plan 11): overview, accounts, projects, usage (dashboard/admin/; a project's
// page: web/admin/project-page.ts). One document and one wiring for the four: <body data-page> says which one it was opened at,
// the menu then changes it in place (page-host.ts). Account commands and popups: web/dashboard/.
import { ApiClient, ApiError } from '../shared/api-client.ts';
import type { ConversationView, ProjectView } from '../shared/api-types.ts';
import { wireTopbar } from '../shared/page-topbar.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { wireAccountActions } from '../dashboard/account-actions-wiring.ts';
import { CompatibilityBanner } from '../dashboard/components/compatibility-banner.ts';
import { DashboardData } from '../dashboard/dashboard-data.ts';
import { createDashboardStore } from '../dashboard/dashboard-store.ts';
import { LastKnownFiguresCache } from '../dashboard/last-known-figures.ts';
import { AccountChip } from '../projects/components/account-chip.ts';
import { ProjectFormDialog } from '../projects/components/project-form-dialog.ts';
import { SettingsDialog } from '../projects/components/settings-dialog.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { AdminData, loadKnownFigures } from './admin-data.ts';
import { wireKeys } from './admin-keys.ts';
import { createAdminStore, toggled } from './admin-store.ts';
import { PAGES, accountUrl, sessionUrl, type AdminPage } from './admin-urls.ts';
import { AdminSide } from './components/admin-side.ts';
import { FiguresTime } from './components/figures-time.ts';
import { switchPair } from './components/switch-pair.ts';
import { AdminAccounts } from './pages/accounts-page.ts';
import { AdminOverview } from './pages/overview-page.ts';
import { AdminProjects } from './pages/projects-page.ts';
import { AdminUsage } from './pages/usage-page.ts';
import { PageHost } from './page-host.ts';
import { recallProjectsView } from './projects-view-memory.ts';
import { endTabMemory, recallTab, rememberTab } from './tab-memory.ts';
import { tr } from '../shared/i18n.ts';

const REFRESH_MS = 60_000;

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`page is missing ${selector}`);
  return el;
}

let page = document.body.dataset['page'] as AdminPage;
const asked = (name: string) => new URLSearchParams(location.search).get(name);
const leave = () => {
  endTabMemory();
  location.assign('/');
};
const api = new ApiClient({ onUnauthorized: leave });
const lastKnown = new LastKnownFiguresCache();
const accounts = createDashboardStore(lastKnown.load()); // previous visit's figures: on screen at once, dimmed
const projects = createProjectsStore();
const admin = createAdminStore(asked('id'));
recallTab({ accounts, projects, admin });
recallProjectsView(admin);
rememberTab({ accounts, projects, admin });

const accountsData = new DashboardData(api, accounts, lastKnown);
const projectsData = new ProjectsData(api, projects);
const adminData = new AdminData(api, admin, projects);
const toast = createToast(element('#toast', HTMLElement));
const launcher = element('quick-launcher', QuickLauncher);
const settings = element('settings-dialog', SettingsDialog);

// ---- loading: the pages about limits read `/usage`; Projects only shows the last known figures in the menu ----
const showsFigures = () => page !== 'projects';
const showsSessions = () => page === 'overview' || page === 'projects';
const loadAccounts = (options?: { fresh?: boolean }) =>
  showsFigures() ? accountsData.loadAccounts(options) : loadKnownFigures(api, accounts);
async function loadProjects(): Promise<void> {
  await projectsData.loadProjects();
  if (showsSessions()) await adminData.loadSessions();
}

// ---- actions ----
async function opening(key: string, work: () => Promise<void>): Promise<void> {
  if (admin.state.opening.has(key)) return;
  admin.update((s) => ({ opening: toggled(s.opening, key, true) }));
  try {
    await work();
  } finally {
    admin.update((s) => ({ opening: toggled(s.opening, key, false) }));
  }
}

const launchNew = (p: ProjectView) =>
  opening(`new:${p.id}`, async () => {
    try {
      toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'new' })));
      void loadProjects();
    } catch (err) {
      toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
    }
  });

/** "Tiếp tục": one that runs elsewhere needs the owner's answer (decision 38), asked on the conversation's own page. */
const resume = (p: ProjectView, c: ConversationView) =>
  opening(c.sessionId, async () => {
    try {
      toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'resume', sessionId: c.sessionId, ifRunning: null })));
      void loadProjects();
    } catch (err) {
      if (err instanceof ApiError && err.body?.code?.startsWith('CONVERSATION_RUNNING')) location.assign(sessionUrl(p, c));
      else toast(tr(`Could not open it: ${errorMessage(err)}`, `Không mở được: ${errorMessage(err)}`));
    }
  });

const actions = wireAccountActions({
  api,
  store: accounts,
  toast,
  reload: loadAccounts,
  refreshFigures: (account) => accountsData.refreshFigures(account),
  onSwitched: () => {
    void projectsData.loadAccount();
    void loadProjects();
  },
  onConnected: (id) => {
    admin.update({ picked: id });
    if (page === 'accounts') history.replaceState(null, '', accountUrl(id));
  },
  switchNote: (to) => switchPair(accounts.state, to),
});

// ---- the frame ----
const side = element('admin-side', AdminSide).init({ page, accounts, projects });
element('account-chip', AccountChip).init({ store: projects });
element('figures-time', FiguresTime).init({ store: accounts, refresh: () => loadAccounts({ fresh: true }) });
element('compatibility-banner', CompatibilityBanner).init({ store: accounts });
settings.init({ api, store: projects, toast });
launcher.init({ api, toast, onLaunched: () => void loadProjects() });
wireTopbar({ api, toast, launcher, settings, locked: endTabMemory });

// ---- the pages ----
const form = element('project-form-dialog', ProjectFormDialog).init({
  api,
  store: projects,
  toast,
  onDone: () => {
    void loadProjects();
    void projectsData.loadSuggestions();
  },
});
const host = new PageHost({
  main: element('.ad-main', HTMLElement),
  make: {
    overview: () => new AdminOverview().init({ ...actions.view, projects, admin, resume }),
    accounts: () => new AdminAccounts().init({ ...actions.view, admin, loadHistory: (id) => void adminData.loadHistory(id) }),
    usage: () => new AdminUsage().init({ store: accounts }),
    projects: () =>
      new AdminProjects().init({
        projects,
        admin,
        search: (query) => adminData.search(query),
        resume,
        launchNew: (p) => void launchNew(p),
        openEditor: (p) =>
          void api.openProjectEntry(p.id, '', 'vscode').then(
            () => toast(tr(`Opening ${p.name} in VS Code`, `Đang mở ${p.name} trong VS Code`)),
            (err) => toast(errorMessage(err)),
          ),
        edit: (p, path) => void form.open(p, path),
        retry: () => void loadProjects(),
      }),
  },
  entered: (next) => {
    page = next;
    side.mark(page);
    if (page === 'accounts') admin.update({ picked: asked('id') });
    void loadAccounts();
    if (page === 'projects') void projectsData.loadSuggestions();
    void loadProjects().then(openAskedForm);
  },
});
wireKeys((href) => host.go(href));

/** A link to a project whose folder is gone (overview): its form, once. */
function openAskedForm(): void {
  const p = page === 'projects' ? projects.state.projects?.find((x) => x.id === asked('edit')) : undefined;
  if (!p) return;
  history.replaceState(null, '', PAGES.projects);
  void form.open(p);
}

const autoLoad = () => {
  if (actions.busy() || launcher.isOpen() || settings.isOpen() || form.isOpen()) return;
  void loadAccounts();
  void loadProjects();
  void projectsData.loadAccount();
};
window.addEventListener('focus', autoLoad); // back from the terminal window
setInterval(() => document.visibilityState === 'visible' && autoLoad(), REFRESH_MS);
host.start(page);
void accountsData.loadCompatibility();
void projectsData.loadAccount();
void projectsData.loadSettings();
