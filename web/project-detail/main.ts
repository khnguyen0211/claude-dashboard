// Entry of a project's page (/manage/projects/detail/?id=<project id>&tab=…), removed mockup project-detail-v4: the
// left column's head (name, "+ Mới", tabs) and three tabs — Conversations (Claude Code's conversations of the
// folder), Source (folder tree + read-only file view), Harness (what Claude Code reads; same file view). The tab is
// in the URL (Back / F5). Coming back to the browser tab re-lists what is shown (files change in the editor, Claude
// Code writes conversations); the Conversations tab also refreshes every 30 s; never while a popup is open.
import { ApiClient } from '../shared/api-client.ts';
import type { IfRunning, ProjectView } from '../shared/api-types.ts';
import { PAGE_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { QuickLauncher } from '../shared/quick-launcher.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { wireTopbar } from '../shared/page-topbar.ts';
import { AccountChip } from '../projects/components/account-chip.ts';
import { SettingsDialog } from '../projects/components/settings-dialog.ts';
import { ProjectsData } from '../projects/projects-data.ts';
import { createProjectsStore } from '../projects/projects-store.ts';
import { FileView } from './components/file-view.ts';
import { ProjectSideHead } from './components/project-side-head.ts';
import { ProjectTree } from './components/project-tree.ts';
import { ConversationList } from './conversations/components/conversation-list.ts';
import { ConversationPane } from './conversations/components/conversation-pane.ts';
import { RunningDialog } from './conversations/components/running-dialog.ts';
import { TurnBranchDialog } from './conversations/components/turn-branch-dialog.ts';
import { ConversationsData } from './conversations/conversations-data.ts';
import { DetailData } from './detail-data.ts';
import { createDetailStore } from './detail-store.ts';
import { HarnessList } from './harness/components/harness-list.ts';
import { searchWithTab, tabFromSearch, type PageTab } from './page-tabs.ts';
import { wireTurnBranch } from './turn-branch-launch.ts';
import { tr } from '../shared/i18n.ts';

const REFRESH_MS = 30_000;

/** Shows the elements of `tab` (data-tab lists the tabs an element belongs to, space-separated), hides the rest. */
function showTab(tab: PageTab): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-tab]')) el.hidden = !(el.dataset.tab ?? '').split(' ').includes(tab);
}

function element<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`project page is missing ${selector}`);
  return el;
}

const projectId = new URLSearchParams(location.search).get('id') ?? '';
const api = new ApiClient();
const projects = createProjectsStore();
const projectsData = new ProjectsData(api, projects);
const store = createDetailStore(projectId, tabFromSearch(location.search));
const data = new DetailData(api, store);
const conversations = new ConversationsData(api, store);
const toast = createToast(element('#toast', HTMLElement));
const launcher = element('quick-launcher', QuickLauncher);
const settings = element('settings-dialog', SettingsDialog);
const running = element('running-dialog', RunningDialog);
const branching = element('turn-branch-dialog', TurnBranchDialog);
const project = () => projects.state.projects?.find((p) => p.id === projectId);
const popupOpen = () => launcher.isOpen() || settings.isOpen() || running.isOpen() || branching.isOpen();

async function launchNew(p: ProjectView): Promise<void> {
  const key = `${p.id}:new`;
  projects.update((s) => ({ busy: new Set([...s.busy, key]) }));
  try {
    toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'new' })));
  } catch (err) {
    toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
  } finally {
    projects.update((s) => ({ busy: new Set([...s.busy].filter((k) => k !== key)) }));
    void projectsData.loadProjects();
    void conversations.load(true);
  }
}

/** ▶ Tiếp tục / ⑂ Bản sao of a conversation; when it runs elsewhere the popup asks first (decision 38). */
async function launchConversation(sessionId: string, mode: 'resume' | 'fork', ifRunning: IfRunning | null = null): Promise<void> {
  const p = project();
  try {
    const r = await conversations.launch(sessionId, mode, ifRunning);
    if (r && p) toast(launchedMessage(p, r));
  } catch (err) {
    toast(tr(`Could not open it: ${errorMessage(err)}`, `Không mở được: ${errorMessage(err)}`));
  } finally {
    void projectsData.loadProjects();
  }
}

async function open(path: string, app: 'vscode' | 'explorer'): Promise<void> {
  try {
    await api.openProjectEntry(projectId, path, app);
    toast(
      app === 'vscode'
        ? tr(`Opening ${path || tr('folder', 'thư mục')} in VS Code`, `Đang mở ${path || tr('folder', 'thư mục')} trong VS Code`)
        : tr('Opened Explorer', 'Đã mở Explorer'),
    );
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
    toast(tr('Path copied', 'Đã copy đường dẫn'));
  } catch {
    toast(full); // clipboard refused: the path is at least readable
  }
}

/** Phones: the list is above the view; after a choice, scroll down to it. */
const scrollTo = (selector: string) => () => {
  if (matchMedia('(max-width: 760px)').matches) document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// A tab's data loads the first time it is opened, then stays (switching back shows it as it was).
// Source and Harness show the same folder listings and the same file: one load for both.
const started = new Set<'conversations' | 'files'>();
function enter(tab: PageTab): void {
  store.update({ tab });
  showTab(tab);
  const part = tab === 'conversations' ? 'conversations' : 'files';
  if (started.has(part)) return;
  started.add(part);
  void (part === 'conversations' ? conversations.load() : data.start());
}
function selectTab(tab: PageTab): void {
  if (tab === store.state.tab) return;
  history.pushState({ tab }, '', searchWithTab(location.search, tab));
  enter(tab);
}

startAmbientSky(element('#sky', HTMLCanvasElement), PAGE_SKY);
element('account-chip', AccountChip).init({ store: projects });
element('project-side-head', ProjectSideHead).init({ projects, store, launchNew: (p) => void launchNew(p), selectTab });
element('conversation-list', ConversationList).init({ store, data: conversations, chosen: scrollTo('#conversation-pane') });
element('conversation-pane', ConversationPane).init({
  store,
  data: conversations,
  projects,
  launchNew: (p) => void launchNew(p),
  launch: (c, mode) => void launchConversation(c.sessionId, mode),
  branch: wireTurnBranch({
    api,
    store,
    conversations,
    dialog: branching,
    project,
    toast,
    launched: () => void projectsData.loadProjects(),
  }),
  toast,
});
running.init({
  store,
  // A background session can only be copied; one open in a terminal: open it anyway, or a copy
  answer: (q, ifRunning) =>
    void (q.background ? launchConversation(q.sessionId, 'fork') : launchConversation(q.sessionId, 'resume', ifRunning)),
  dismiss: () => conversations.dismiss(),
});
element('project-tree', ProjectTree).init({
  store,
  data,
  projects,
  openFolder: () => void open('', 'explorer'),
  fileChosen: scrollTo('#file-view'),
});
element('harness-list', HarnessList).init({ store, data, fileChosen: scrollTo('#file-view') });
element('file-view', FileView).init({ store, open: (path, app) => void open(path, app), copyPath: (path) => void copyPath(path) });
launcher.init({ api, toast, onLaunched: () => void projectsData.loadProjects() });
settings.init({ api, store: projects, toast });

wireTopbar({ api, toast, launcher, settings });

window.addEventListener('popstate', () => enter(tabFromSearch(location.search)));
window.addEventListener('focus', () => {
  if (popupOpen()) return;
  projectsData.refresh();
  if (started.has('files')) data.refresh();
  if (started.has('conversations')) void conversations.load(true);
});
setInterval(() => {
  if (store.state.tab === 'conversations' && document.visibilityState === 'visible' && !popupOpen()) void conversations.load(true);
}, REFRESH_MS);

// ?session=<id>: a link to one conversation (the tables of "Hải đăng", plan 11); unknown = the newest, as without it
const linked = new URLSearchParams(location.search).get('session');
if (linked) conversations.select(linked);
projectsData.refresh();
void projectsData.loadSettings();
enter(store.state.tab);
