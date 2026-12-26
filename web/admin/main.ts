// Entry of the pages of "Lighthouse" that show tables (plan 11): overview, accounts, projects, usage (dashboard/admin/; a project's
// page: web/admin/project-page.ts). One document and one wiring for the four: <body data-page> says which one it was opened at,
// the menu then changes it in place (page-host.ts). Account commands and popups: web/dashboard/.
import type { ConversationView, ProjectView } from '../shared/api-types.ts';
import { pageElement } from '../shared/page-element.ts';
import { errorMessage } from '../shared/toast.ts';
import { wireAccountActions } from '../dashboard/account-actions-wiring.ts';
import { CompatibilityBanner } from '../dashboard/components/compatibility-banner.ts';
import { DashboardData } from '../dashboard/dashboard-data.ts';
import { ProjectFormDialog } from '../projects/components/project-form-dialog.ts';
import { AdminData, loadKnownFigures } from './admin-data.ts';
import { wireKeys } from './admin-keys.ts';
import { PAGES, accountUrl, type AdminPage } from './admin-urls.ts';
import { FiguresTime } from './components/figures-time.ts';
import { switchPair } from './components/switch-pair.ts';
import { AdminAccounts } from './pages/accounts-page.ts';
import { AdminOverview } from './pages/overview-page.ts';
import { AdminProjects } from './pages/projects-page.ts';
import { AdminUsage } from './pages/usage-page.ts';
import { createPageFrame } from './page-frame.ts';
import { PageHost } from './page-host.ts';
import { recallProjectsView } from './projects-view-memory.ts';
import { tr } from '../shared/i18n.ts';

const REFRESH_MS = 60_000;

const asked = (name: string) => new URLSearchParams(location.search).get(name);
let page = document.body.dataset['page'] as AdminPage;
const frame = createPageFrame({ page, picked: asked('id'), settled: () => void loadProjects() });
const { api, accounts, projects, admin, projectsData, toast, launching, side } = frame;
recallProjectsView(admin);
const accountsData = new DashboardData(api, accounts, frame.lastKnown);
const adminData = new AdminData(api, admin, projects);

// ---- loading: the pages about limits read `/usage`; Projects only shows the last known figures in the menu ----
const showsFigures = () => page !== 'projects';
const showsSessions = () => page === 'overview' || page === 'projects';
const loadAccounts = (options?: { fresh?: boolean }) =>
  showsFigures() ? accountsData.loadAccounts(options) : loadKnownFigures(api, accounts, projectsData);
/** The chip in the bar; on Projects `loadAccounts` has read what it shows already. */
const loadChip = () => showsFigures() && void projectsData.loadAccount();
async function loadProjects(): Promise<void> {
  await projectsData.loadProjects();
  if (showsSessions()) await adminData.loadSessions();
}

// ---- actions ----
const resume = (p: ProjectView, c: ConversationView) => void launching.open(p, c);
const actions = wireAccountActions({
  api,
  store: accounts,
  toast,
  reload: loadAccounts,
  refreshFigures: (account) => accountsData.refreshFigures(account),
  onSwitched: () => {
    loadChip();
    void loadProjects();
  },
  onConnected: (id) => {
    admin.update({ picked: id });
    if (page === 'accounts') history.replaceState(null, '', accountUrl(id));
  },
  switchNote: (to) => switchPair(accounts.state, to),
  openFolder: launching.openFolder,
});

// ---- the frame ----
pageElement('figures-time', FiguresTime).init({ store: accounts, refresh: () => loadAccounts({ fresh: true }) });
pageElement('compatibility-banner', CompatibilityBanner).init({ store: accounts });

// ---- the pages ----
const form = pageElement('project-form-dialog', ProjectFormDialog).init({
  api,
  store: projects,
  toast,
  onDone: () => {
    void loadProjects();
    void projectsData.loadSuggestions();
  },
});
const host = new PageHost({
  main: pageElement('.ad-main', HTMLElement),
  make: {
    overview: () => new AdminOverview().init({ ...actions.view, projects, admin, openings: launching.store, resume }),
    accounts: () => new AdminAccounts().init({ ...actions.view, admin, loadHistory: (id) => void adminData.loadHistory(id) }),
    usage: () => new AdminUsage().init({ store: accounts }),
    projects: () =>
      new AdminProjects().init({
        projects,
        admin,
        openings: launching.store,
        search: (query) => adminData.search(query),
        resume,
        launchNew: (p) => void launching.launchNew(p),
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
  if (actions.busy() || frame.isAsking() || form.isOpen()) return;
  void loadAccounts();
  void loadProjects();
  loadChip();
};
window.addEventListener('focus', autoLoad); // back from the terminal window
setInterval(() => document.visibilityState === 'visible' && autoLoad(), REFRESH_MS);
host.start(page);
void accountsData.loadCompatibility();
loadChip();
void projectsData.loadSettings();
