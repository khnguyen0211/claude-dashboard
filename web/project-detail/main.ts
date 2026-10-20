// Entry of a project's page (/manage/projects/detail/?id=<project id>): the header (from the Projects list) and
// the "Cấu trúc" tab (folder tree + read-only file view). Re-lists what is shown when the owner comes back to the
// tab (files change in the editor), never while a popup is open.
import { ApiClient } from '../shared/api-client.ts';
import type { ProjectView } from '../shared/api-types.ts';
import { PAGE_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { AccountChip } from '../projects/components/account-chip.ts';
import { TerminalSettingsDialog } from '../projects/components/terminal-settings-dialog.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { FileView } from './components/file-view.ts';
import { ProjectHeader } from './components/project-header.ts';
import { ProjectTree } from './components/project-tree.ts';
import { DetailData } from './detail-data.ts';
import { createDetailStore } from './detail-store.ts';

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`project page is missing ${selector}`);
  return el;
}

const projectId = new URLSearchParams(location.search).get('id') ?? '';
const api = new ApiClient();
const projects = createProjectsStore();
const projectsData = new ProjectsData(api, projects);
const store = createDetailStore(projectId);
const data = new DetailData(api, store);
const toast = createToast(element('#toast', HTMLElement));
const launcher = element('quick-launcher', QuickLauncher);
const settings = element('terminal-settings-dialog', TerminalSettingsDialog);
const project = () => projects.state.projects?.find((p) => p.id === projectId);

async function launch(p: ProjectView, mode: 'continue' | 'new'): Promise<void> {
  const key = `${p.id}:${mode}`;
  projects.update((s) => ({ busy: new Set([...s.busy, key]) }));
  try {
    toast(launchedMessage(p, await api.launchProject(p.id, mode)));
  } catch (err) {
    toast(`Không mở được ${p.name}: ${errorMessage(err)}`);
  } finally {
    projects.update((s) => ({ busy: new Set([...s.busy].filter((k) => k !== key)) }));
    void projectsData.loadProjects();
  }
}

async function open(path: string, app: 'vscode' | 'explorer'): Promise<void> {
  try {
    await api.openProjectEntry(projectId, path, app);
    toast(app === 'vscode' ? `Đang mở ${path || 'thư mục'} trong VS Code` : 'Đã mở Explorer');
  } catch (err) {
    toast(errorMessage(err));
  }
}

async function copyPath(rel: string): Promise<void> {
  const root = project()?.path;
  if (!root) return;
  const full = rel ? `${root}\\${rel.replaceAll('/', '\\')}` : root;
  try {
    await navigator.clipboard.writeText(full);
    toast('Đã copy đường dẫn');
  } catch {
    toast(full); // clipboard refused: the path is at least readable
  }
}

startAmbientSky(element('#sky', HTMLCanvasElement), PAGE_SKY);
element('account-chip', AccountChip).init({ store: projects });
element('project-header', ProjectHeader).init({ store: projects, projectId, launch: (p, mode) => void launch(p, mode) });
element('project-tree', ProjectTree).init({
  store,
  data,
  projects,
  openFolder: () => void open('', 'explorer'),
  fileChosen: () => {
    if (matchMedia('(max-width: 760px)').matches)
      document.querySelector('#file-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
});
element('file-view', FileView).init({ store, open: (path, app) => void open(path, app), copyPath: (path) => void copyPath(path) });
launcher.init({ api, toast, onLaunched: () => void projectsData.loadProjects() });
settings.init({ api, store: projects, toast });

element('#quick-open', HTMLButtonElement).addEventListener('click', () => void launcher.open());
element('#settings', HTMLButtonElement).addEventListener('click', () => settings.open());
element('#lock', HTMLButtonElement).addEventListener('click', async () => {
  await api.lock().catch(() => {});
  location.href = '/';
});

window.addEventListener('focus', () => {
  if (launcher.isOpen() || settings.isOpen()) return;
  projectsData.refresh();
  data.refresh();
});
projectsData.refresh();
void projectsData.loadSettings();
void data.start();
