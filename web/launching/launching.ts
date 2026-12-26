// Opening Claude Code in a terminal, the ONE way for every page (plan 18, C1-C2): a new conversation of a project, one of its
// conversations (resume, copy), any folder. Always the same steps: which account (<launch-dialog>, plans/16) -> the server ->
// when the conversation runs already, the question right there with the account kept (<running-dialog>, decision 38) -> a toast
// that says what opened. A button shows "Opening…" from the click to the end, so a second click opens nothing.
import { ApiError, type ApiClient } from '../shared/api-client.ts';
import type { ConversationView, IfRunning, ProjectView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';
import { launchedMessage, splitFolder } from '../shared/project-format.ts';
import { Store } from '../shared/store.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import { lastFolder } from './last-folder.ts';
import type { LaunchDialog } from './launch-dialog.ts';
import type { LaunchQuestion } from './launch-view.ts';
import type { RunningDialog } from './running-dialog.ts';

export interface OpeningState {
  /** What is being opened: `newKey(project)` or a conversation's session id. */
  readonly opening: ReadonlySet<string>;
}
export type OpeningStore = Store<OpeningState>;

export const newKey = (p: Pick<ProjectView, 'id'>): string => `new:${p.id}`;

type Chosen = Pick<ConversationView, 'sessionId' | 'lastLaunch'>;

export interface LaunchingDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  readonly dialog: Pick<LaunchDialog, 'pick' | 'pickFolder' | 'isOpen'>;
  readonly running: Pick<RunningDialog, 'ask' | 'isOpen'>;
  /** The server was asked to open something, whatever it answered: what runs and what was used last may have changed. */
  readonly settled: () => void;
}

/** Runs elsewhere? "terminal" can be opened again or copied, "background" only copied; null = another error. */
function runsElsewhere(err: unknown): 'terminal' | 'background' | null {
  const code = err instanceof ApiError ? err.body?.code : undefined;
  if (code === 'CONVERSATION_RUNNING') return 'terminal';
  return code === 'CONVERSATION_RUNNING_BACKGROUND' ? 'background' : null;
}

export class Launching {
  readonly store: OpeningStore = new Store<OpeningState>({ opening: new Set() });
  readonly #deps: LaunchingDeps;

  constructor(deps: LaunchingDeps) {
    this.#deps = deps;
  }

  /** One of its popups is open: an automatic refresh must not disturb it. */
  isAsking(): boolean {
    return this.#deps.dialog.isOpen() || this.#deps.running.isOpen();
  }

  readonly launchNew = (p: ProjectView): Promise<void> =>
    this.#once(newKey(p), async () => {
      const { api, dialog, toast, settled } = this.#deps;
      try {
        const accountId = await dialog.pick({ project: p, mode: 'new' });
        if (accountId === undefined) return;
        const r = await api.launchProject(p.id, { mode: 'new', accountId }).finally(settled);
        toast(launchedMessage(p, r));
      } catch (err) {
        toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
      }
    });

  /** Resume / copy of a conversation. */
  readonly open = (p: ProjectView, c: Chosen, mode: 'resume' | 'fork' = 'resume'): Promise<void> =>
    this.#once(c.sessionId, async () => {
      try {
        const accountId = await this.pickFor(p, c, mode);
        if (accountId !== undefined) await this.#open(p, c.sessionId, mode, accountId);
      } catch (err) {
        this.#deps.toast(tr(`Could not open it: ${errorMessage(err)}`, `Không mở được: ${errorMessage(err)}`));
      }
    });

  /** Which account opens this conversation; the popup knows which one the dashboard opened it with last. */
  pickFor(p: ProjectView, c: Chosen | undefined, mode: LaunchQuestion['mode']): Promise<string | null | undefined> {
    return this.#deps.dialog.pick({ project: p, mode, lastAccountEmail: c?.lastLaunch?.accountEmail ?? null });
  }

  /** "Open Claude" / "Resume a session": the folder is asked for too. Rejects with the server's reason. */
  readonly openFolder = async (mode: 'new' | 'choose'): Promise<void> => {
    const { api, dialog, toast, settled } = this.#deps;
    const answer = await dialog.pickFolder(mode);
    if (!answer) return;
    const r = await api.openFolder({ ...answer, mode }).finally(settled);
    lastFolder.save(r.cwd);
    const { name } = splitFolder(r.cwd);
    toast(tr(`Opened Claude in ${name} · ${r.accountEmail}`, `Đã mở Claude tại ${name} · ${r.accountEmail}`));
  };

  async #open(p: ProjectView, sessionId: string, mode: 'resume' | 'fork', accountId: string | null): Promise<void> {
    const { api, running, toast, settled } = this.#deps;
    let how = { mode, ifRunning: null as IfRunning | null };
    for (;;) {
      try {
        const r = await api.launchProject(p.id, { ...how, sessionId, accountId }).finally(settled);
        return toast(launchedMessage(p, r));
      } catch (err) {
        const where = runsElsewhere(err);
        if (!where) throw err;
        const answer = await running.ask(where);
        if (!answer) return;
        how = where === 'background' ? { mode: 'fork', ifRunning: null } : { mode, ifRunning: answer };
      }
    }
  }

  async #once(key: string, work: () => Promise<void>): Promise<void> {
    if (this.store.state.opening.has(key)) return;
    this.store.update(({ opening }) => ({ opening: new Set([...opening, key]) }));
    try {
      await work();
    } finally {
      this.store.update(({ opening }) => ({ opening: new Set([...opening].filter((k) => k !== key)) }));
    }
  }
}
