// What every managed page is made of besides its own content (plan 18, C3): one ApiClient, one set of stores, the side menu,
// the bar with its popups, opening terminals, and what the tab keeps for the next page. The pages: main.ts, project-page.ts.
import { AccountChip } from '../projects/components/account-chip.ts';
import { SettingsDialog } from '../projects/components/settings-dialog.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { createDashboardStore } from '../dashboard/dashboard-store.ts';
import { LastKnownFiguresCache } from '../dashboard/last-known-figures.ts';
import { LaunchDialog } from '../launching/launch-dialog.ts';
import { Launching } from '../launching/launching.ts';
import { RunningDialog } from '../launching/running-dialog.ts';
import { ApiClient } from '../shared/api-client.ts';
import { wireTopbar } from '../shared/page-topbar.ts';
import { pageElement } from '../shared/page-element.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast } from '../shared/toast.ts';
import { createAdminStore } from './admin-store.ts';
import type { AdminPage } from './admin-urls.ts';
import { AdminSide } from './components/admin-side.ts';
import { endTabMemory, leaveLocked, recallTab, rememberTab } from './tab-memory.ts';

export interface PageFrameOptions {
  readonly page: AdminPage;
  /** The account the address asks for (Accounts page). */
  readonly picked?: string | null;
  /** The server was asked to open a terminal: what the page lists may have changed. */
  readonly settled: () => void;
}

export type PageFrame = ReturnType<typeof createPageFrame>;

export function createPageFrame({ page, picked = null, settled }: PageFrameOptions) {
  const api = new ApiClient({ onUnauthorized: leaveLocked });
  const lastKnown = new LastKnownFiguresCache();
  // The previous visit's figures are on screen at once, dimmed
  const stores = { accounts: createDashboardStore(lastKnown.load()), projects: createProjectsStore(), admin: createAdminStore(picked) };
  recallTab(stores);
  rememberTab(stores);

  const toast = createToast(pageElement('#toast', HTMLElement));
  const launcher = pageElement('quick-launcher', QuickLauncher);
  const settings = pageElement('settings-dialog', SettingsDialog);
  const dialog = pageElement('launch-dialog', LaunchDialog).init({ api });
  const launching = new Launching({ api, toast, dialog, running: pageElement('running-dialog', RunningDialog), settled });
  launcher.init({ api, launchNew: launching.launchNew });
  settings.init({ api, store: stores.projects, toast });
  pageElement('account-chip', AccountChip).init({ store: stores.projects });
  wireTopbar({ api, toast, launcher, settings, locked: endTabMemory });

  return {
    api,
    lastKnown,
    ...stores,
    toast,
    launching,
    projectsData: new ProjectsData(api, stores.projects),
    side: pageElement('admin-side', AdminSide).init({ page, accounts: stores.accounts, projects: stores.projects }),
    /** A popup of the frame is open: an automatic refresh must not disturb it. */
    isAsking: () => launcher.isOpen() || settings.isOpen() || launching.isAsking(),
  };
}
