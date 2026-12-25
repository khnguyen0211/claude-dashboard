// Entry of a project's page in "Hải đăng" (plan 11): the page of the other UIs as it is (web/project-detail/main.ts: conversations,
// source, harness, launching), inside the side menu. The menu's figures are the last known ones: nothing here runs `/usage`.
import '../project-detail/main.ts';
import { ApiClient } from '../shared/api-client.ts';
import { createDashboardStore } from '../dashboard/dashboard-store.ts';
import { LastKnownFiguresCache } from '../dashboard/last-known-figures.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { loadKnownFigures } from './admin-data.ts';
import { wireKeys } from './admin-keys.ts';
import { createAdminStore } from './admin-store.ts';
import { AdminSide } from './components/admin-side.ts';
import { endTabMemory, recallTab, rememberTab } from './tab-memory.ts';

const REFRESH_MS = 60_000;

const api = new ApiClient();
const accounts = createDashboardStore(new LastKnownFiguresCache().load());
const projects = createProjectsStore();
const stores = { accounts, projects, admin: createAdminStore() };
recallTab(stores);
rememberTab(stores);
document.getElementById('lock')?.addEventListener('click', endTabMemory);

const side = document.querySelector('admin-side');
if (!(side instanceof AdminSide)) throw new Error('page is missing <admin-side>');
side.init({ page: 'projects', accounts, projects });
wireKeys();

const projectsData = new ProjectsData(api, projects);
const load = () => {
  void loadKnownFigures(api, accounts);
  void projectsData.loadProjects();
};
window.addEventListener('focus', load);
setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
load();
