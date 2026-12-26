// The content of a project's page (/manage/projects/detail/?id=<project id>&tab=…), removed mockup project-detail-v4: the
// left column's head (name, "+ New", tabs) and three tabs — Conversations (Claude Code's conversations of the
// folder), Source (folder tree + read-only file view), Harness (what Claude Code reads; same file view). The tab is
// in the URL (Back / F5). Coming back to the browser tab re-lists what is shown (files change in the editor, Claude
// Code writes conversations); the Conversations tab also refreshes every 30 s; never while a popup is open.
// The frame around it (menu, bar, opening terminals): web/manage/project-page.ts.
import type { ApiClient } from '../shared/api-client.ts';
import { pageElement } from '../shared/page-element.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import type { Launching } from '../launching/launching.ts';
import type { ProjectsData } from '../projects/projects-data.ts';
import type { ProjectsStore } from '../projects/projects-store.ts';
import { FileView } from './components/file-view.ts';
import { ProjectSideHead } from './components/project-side-head.ts';
import { ProjectTree } from './components/project-tree.ts';
import { ConversationList } from './conversations/components/conversation-list.ts';
import { ConversationPane } from './conversations/components/conversation-pane.ts';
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

/** Phones: the list is above the view; after a choice, scroll down to it. */
const scrollTo = (selector: string) => () => {
  if (matchMedia('(max-width: 760px)').matches) document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

export interface ProjectDetailFrame {
  readonly api: ApiClient;
  readonly projects: ProjectsStore;
  readonly projectsData: Pick<ProjectsData, 'loadProjects'>;
  readonly toast: Toast;
  readonly launching: Launching;
  readonly isAsking: () => boolean;
}

export function wireProjectDetail({ api, projects, projectsData, toast, launching, isAsking }: ProjectDetailFrame) {
  const projectId = new URLSearchParams(location.search).get('id') ?? '';
  const store = createDetailStore(projectId, tabFromSearch(location.search));
  const data = new DetailData(api, store);
  const conversations = new ConversationsData(api, store);
  const branching = pageElement('turn-branch-dialog', TurnBranchDialog);
  const project = () => projects.state.projects?.find((p) => p.id === projectId);
  /** One of the listed conversations (the popups say with which account it was opened last). */
  const listed = (sessionId: string) => {
    const { load } = store.state.conversations;
    return load.status === 'ok' ? load.items.find((c) => c.sessionId === sessionId) : undefined;
  };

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

  pageElement('project-side-head', ProjectSideHead).init({
    projects,
    store,
    openings: launching.store,
    launchNew: (p) => void launching.launchNew(p),
    selectTab,
  });
  pageElement('conversation-list', ConversationList).init({ store, data: conversations, chosen: scrollTo('#conversation-pane') });
  pageElement('conversation-pane', ConversationPane).init({
    store,
    data: conversations,
    projects,
    openings: launching.store,
    launchNew: (p) => void launching.launchNew(p),
    launch: (c, mode) => {
      const p = project();
      if (p) void launching.open(p, c, mode);
    },
    branch: wireTurnBranch({
      api,
      store,
      conversations,
      dialog: branching,
      project,
      pickAccount: async (sessionId) => {
        const p = project();
        return p && launching.pickFor(p, listed(sessionId), 'turn-branch');
      },
      toast,
      launched: () => void projectsData.loadProjects(),
    }),
    toast,
  });
  pageElement('project-tree', ProjectTree).init({
    store,
    data,
    projects,
    openFolder: () => void open('', 'explorer'),
    fileChosen: scrollTo('#file-view'),
  });
  pageElement('harness-list', HarnessList).init({ store, data, fileChosen: scrollTo('#file-view') });
  pageElement('file-view', FileView).init({ store, open: (path, app) => void open(path, app), copyPath: (path) => void copyPath(path) });
  window.addEventListener('popstate', () => enter(tabFromSearch(location.search)));
  setInterval(() => {
    if (store.state.tab === 'conversations' && document.visibilityState === 'visible' && !isAsking() && !branching.isOpen())
      void conversations.load(true);
  }, REFRESH_MS);

  // ?session=<id>: a link to one conversation (the tables of conversations, plan 11); unknown = the newest, as without it
  const linked = new URLSearchParams(location.search).get('session');
  if (linked) conversations.select(linked);
  return {
    start: () => enter(store.state.tab),
    /** Reads again what the owner has opened so far. */
    refresh(): void {
      if (started.has('files')) data.refresh();
      if (started.has('conversations')) void conversations.load(true);
    },
    launched: () => void conversations.load(true),
    isAsking: () => branching.isOpen(),
  };
}
