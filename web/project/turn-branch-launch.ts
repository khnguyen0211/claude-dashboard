// Wiring of "⑂ Branch from here" on the project page (plans/09 §4.6), kept out of main.ts (size): a turn chosen in the
// pane -> the popup asks -> which account (plans/16) -> the branch opens in a terminal -> a toast says what opened and with which account.
import type { ApiClient } from '../shared/api-client.ts';
import type { ProjectView, TurnView } from '../shared/api-types.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { errorMessage } from '../shared/toast.ts';
import type { TurnBranchDialog } from './conversations/components/turn-branch-dialog.ts';
import type { ConversationsData } from './conversations/conversations-data.ts';
import { TurnBranchData } from './conversations/turn-branch-data.ts';
import type { DetailStore, TurnBranchQuestion } from './detail-store.ts';
import { tr } from '../shared/i18n.ts';

export interface TurnBranchWiring {
  readonly api: ApiClient;
  readonly store: DetailStore;
  readonly conversations: ConversationsData;
  readonly dialog: TurnBranchDialog;
  readonly project: () => ProjectView | undefined;
  /** The account to open the branch with: null = the machine's, undefined = cancelled. */
  readonly pickAccount: (sessionId: string) => Promise<string | null | undefined>;
  readonly toast: (text: string) => void;
  /** After every try (the project's "Last activity" may have changed). */
  readonly launched: () => void;
}

/** Wires the popup; returns what the pane calls when the owner picks a turn. */
export function wireTurnBranch(w: TurnBranchWiring): (sessionId: string, t: TurnView) => void {
  const branches = new TurnBranchData(w.api, w.store, w.conversations);
  const confirm = async (q: TurnBranchQuestion): Promise<void> => {
    branches.dismiss();
    try {
      const accountId = await w.pickAccount(q.sessionId);
      if (accountId === undefined) return;
      const r = await branches.confirm(q, accountId);
      const p = w.project();
      if (p) w.toast(launchedMessage(p, r));
    } catch (err) {
      w.toast(tr(`Could not branch: ${errorMessage(err)}`, `Không rẽ nhánh được: ${errorMessage(err)}`));
    } finally {
      w.launched();
    }
  };
  w.dialog.init({ store: w.store, dismiss: () => branches.dismiss(), confirm: (q) => void confirm(q) });
  return (sessionId, t) => branches.ask(sessionId, t);
}
