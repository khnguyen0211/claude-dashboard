// Opening a terminal from the project page: a new conversation, ▶ Tiếp tục / ⑂ Bản sao of the chosen one, and which account
// works there (plans/16). Kept out of main.ts (size).
import type { ApiClient } from '../shared/api-client.ts';
import type { IfRunning, ProjectView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import type { PickAccount } from '../projects/components/launch-dialog.ts';
import type { LaunchQuestion } from '../projects/launch-view.ts';
import type { ProjectsStore } from '../projects/projects-store.ts';
import type { ConversationsData } from './conversations/conversations-data.ts';
import type { DetailStore, RunningQuestion } from './detail-store.ts';

export interface ConversationLaunchDeps {
  readonly api: ApiClient;
  readonly projects: ProjectsStore;
  readonly store: DetailStore;
  readonly conversations: ConversationsData;
  readonly project: () => ProjectView | undefined;
  readonly pickAccount: PickAccount;
  readonly toast: Toast;
  /** After every try (the project's "Lần cuối" may have changed). */
  readonly launched: () => void;
}

export function wireConversationLaunch(d: ConversationLaunchDeps) {
  const { api, projects, conversations, toast } = d;

  async function launchNew(p: ProjectView): Promise<void> {
    const key = `${p.id}:new`;
    projects.update((s) => ({ busy: new Set([...s.busy, key]) }));
    try {
      const accountId = await d.pickAccount({ project: p, mode: 'new' });
      if (accountId === undefined) return;
      toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'new', accountId })));
    } catch (err) {
      toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
    } finally {
      projects.update((s) => ({ busy: new Set([...s.busy].filter((k) => k !== key)) }));
      d.launched();
      void conversations.load(true);
    }
  }

  /** Which account opens a conversation of this project; the popup knows which one the dashboard opened it with last. */
  async function pickFor(sessionId: string, mode: LaunchQuestion['mode']): Promise<string | null | undefined> {
    const p = d.project();
    if (!p) return undefined;
    const { load } = d.store.state.conversations;
    const c = load.status === 'ok' ? load.items.find((x) => x.sessionId === sessionId) : undefined;
    return d.pickAccount({ project: p, mode, lastAccountEmail: c?.lastLaunch?.accountEmail ?? null });
  }

  async function open(
    sessionId: string,
    mode: 'resume' | 'fork',
    choose: () => Promise<string | null | undefined>,
    ifRunning: IfRunning | null,
  ): Promise<void> {
    const p = d.project();
    try {
      const accountId = await choose();
      if (accountId === undefined) return;
      const r = await conversations.launch(sessionId, mode, { ifRunning, accountId });
      if (r && p) toast(launchedMessage(p, r));
    } catch (err) {
      toast(tr(`Could not open it: ${errorMessage(err)}`, `Không mở được: ${errorMessage(err)}`));
    } finally {
      d.launched();
    }
  }

  return {
    launchNew,
    pickFor,
    /** ▶ Tiếp tục / ⑂ Bản sao: the account first; when it runs elsewhere <running-dialog> asks (decision 38). */
    launch: (sessionId: string, mode: 'resume' | 'fork') => open(sessionId, mode, () => pickFor(sessionId, mode), null),
    /** The answer to that question, with the account chosen before. A background session can only be copied. */
    answerRunning: (q: RunningQuestion, ifRunning: IfRunning) =>
      open(q.sessionId, q.background ? 'fork' : 'resume', async () => q.accountId, q.background ? null : ifRunning),
  };
}
