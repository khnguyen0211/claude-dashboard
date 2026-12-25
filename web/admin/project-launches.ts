// Opening a project from the tables of the managed pages: a new conversation or one of its rows, after the owner chose the
// account (plans/16). Kept out of main.ts (size); one launch at a time per button.
import { ApiError, type ApiClient } from '../shared/api-client.ts';
import type { ConversationView, ProjectView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import type { PickAccount } from '../projects/components/launch-dialog.ts';
import { toggled, type AdminStore } from './admin-store.ts';
import { sessionUrl } from './admin-urls.ts';

export interface ProjectLaunchDeps {
  readonly api: ApiClient;
  readonly admin: AdminStore;
  readonly pickAccount: PickAccount;
  readonly toast: Toast;
  /** After a launch (the lists changed). */
  readonly launched: () => void;
}

export function wireProjectLaunches({ api, admin, pickAccount, toast, launched }: ProjectLaunchDeps) {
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
        const accountId = await pickAccount({ project: p, mode: 'new' });
        if (accountId === undefined) return;
        toast(launchedMessage(p, await api.launchProject(p.id, { mode: 'new', accountId })));
        launched();
      } catch (err) {
        toast(tr(`Could not open ${p.name}: ${errorMessage(err)}`, `Không mở được ${p.name}: ${errorMessage(err)}`));
      }
    });

  /** "Tiếp tục": one that runs elsewhere needs the owner's answer (decision 38), asked on the conversation's own page. */
  const resume = (p: ProjectView, c: ConversationView) =>
    opening(c.sessionId, async () => {
      try {
        const accountId = await pickAccount({ project: p, mode: 'resume', lastAccountEmail: c.lastLaunch?.accountEmail ?? null });
        if (accountId === undefined) return;
        const r = await api.launchProject(p.id, { mode: 'resume', sessionId: c.sessionId, ifRunning: null, accountId });
        toast(launchedMessage(p, r));
        launched();
      } catch (err) {
        if (err instanceof ApiError && err.body?.code?.startsWith('CONVERSATION_RUNNING')) location.assign(sessionUrl(p, c));
        else toast(tr(`Could not open it: ${errorMessage(err)}`, `Không mở được: ${errorMessage(err)}`));
      }
    });

  return { launchNew, resume };
}
